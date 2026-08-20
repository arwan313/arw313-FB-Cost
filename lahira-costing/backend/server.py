from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="LAHIRA Costing API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ========================
# MODELS
# ========================

# Ingredient Models
class IngredientBase(BaseModel):
    name: str
    category: str = "General"
    unit: str  # kg, liter, pcs, gram, ml
    purchase_unit: str  # kg, liter, pack
    purchase_qty: float  # How many units per purchase (e.g., 1kg = 1000g)
    price_per_purchase: float
    supplier: Optional[str] = None
    min_stock: float = 0
    current_stock: float = 0

class IngredientCreate(IngredientBase):
    pass

class IngredientUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    purchase_unit: Optional[str] = None
    purchase_qty: Optional[float] = None
    price_per_purchase: Optional[float] = None
    supplier: Optional[str] = None
    min_stock: Optional[float] = None
    current_stock: Optional[float] = None

class Ingredient(IngredientBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    price_per_unit: float = 0  # Auto-calculated
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# Incoming Goods Models
class IncomingGoodsItem(BaseModel):
    ingredient_id: str
    ingredient_name: str
    quantity: float
    unit: str
    price_per_unit: float
    total_price: float

class IncomingGoodsBase(BaseModel):
    date: str
    supplier: str
    invoice_number: Optional[str] = None
    items: List[IncomingGoodsItem]
    notes: Optional[str] = None

class IncomingGoodsCreate(IncomingGoodsBase):
    pass

class IncomingGoods(IncomingGoodsBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    total_amount: float = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# Product/Recipe Models
class RecipeIngredient(BaseModel):
    ingredient_id: str
    ingredient_name: str
    quantity: float
    unit: str
    cost: float = 0  # Auto-calculated

class ProductBase(BaseModel):
    name: str
    category: str = "General"
    description: Optional[str] = None
    selling_price: float
    ingredients: List[RecipeIngredient]

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    selling_price: Optional[float] = None
    ingredients: Optional[List[RecipeIngredient]] = None

class Product(ProductBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    total_cost: float = 0  # Auto-calculated
    profit: float = 0  # Auto-calculated
    profit_margin: float = 0  # Auto-calculated percentage
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# Sales Models
class SaleItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    unit_price: float
    cost_per_unit: float
    total_price: float
    total_cost: float
    profit: float

class SaleBase(BaseModel):
    date: str
    customer_name: Optional[str] = None
    items: List[SaleItem]
    notes: Optional[str] = None
    payment_method: str = "Cash"

class SaleCreate(SaleBase):
    pass

class Sale(SaleBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    total_revenue: float = 0
    total_cost: float = 0
    total_profit: float = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# Dashboard Models
class DashboardStats(BaseModel):
    total_ingredients: int
    total_products: int
    total_sales: int
    total_revenue: float
    total_cost: float
    total_profit: float
    inventory_value: float
    low_stock_items: int
    profit_margin: float

class KPIData(BaseModel):
    daily_revenue: List[dict]
    monthly_revenue: List[dict]
    top_products: List[dict]
    cost_breakdown: List[dict]
    profit_by_category: List[dict]

# ========================
# HELPER FUNCTIONS
# ========================

def calculate_price_per_unit(price_per_purchase: float, purchase_qty: float) -> float:
    """Calculate price per smallest unit"""
    if purchase_qty <= 0:
        return 0
    return round(price_per_purchase / purchase_qty, 4)

async def calculate_product_costs(ingredients: List[RecipeIngredient]) -> tuple:
    """Calculate total cost for a product based on its ingredients"""
    total_cost = 0
    updated_ingredients = []
    
    for ing in ingredients:
        # Get ingredient price
        ingredient = await db.ingredients.find_one({"id": ing.ingredient_id}, {"_id": 0})
        if ingredient:
            cost = ing.quantity * ingredient.get('price_per_unit', 0)
            updated_ing = ing.model_dump()
            updated_ing['cost'] = round(cost, 2)
            updated_ingredients.append(RecipeIngredient(**updated_ing))
            total_cost += cost
        else:
            updated_ingredients.append(ing)
    
    return round(total_cost, 2), updated_ingredients

# ========================
# INGREDIENT ENDPOINTS
# ========================

@api_router.get("/")
async def root():
    return {"message": "LAHIRA Costing API"}

@api_router.post("/ingredients", response_model=Ingredient)
async def create_ingredient(input: IngredientCreate):
    ingredient_dict = input.model_dump()
    ingredient_obj = Ingredient(**ingredient_dict)
    
    # Auto-calculate price per unit
    ingredient_obj.price_per_unit = calculate_price_per_unit(
        input.price_per_purchase, input.purchase_qty
    )
    
    doc = ingredient_obj.model_dump()
    await db.ingredients.insert_one(doc)
    return ingredient_obj

@api_router.get("/ingredients", response_model=List[Ingredient])
async def get_ingredients(
    category: Optional[str] = None,
    search: Optional[str] = None,
    low_stock: bool = False
):
    query = {}
    if category:
        query["category"] = category
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    if low_stock:
        query["$expr"] = {"$lte": ["$current_stock", "$min_stock"]}
    
    ingredients = await db.ingredients.find(query, {"_id": 0}).to_list(1000)
    return ingredients

@api_router.get("/ingredients/{ingredient_id}", response_model=Ingredient)
async def get_ingredient(ingredient_id: str):
    ingredient = await db.ingredients.find_one({"id": ingredient_id}, {"_id": 0})
    if not ingredient:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    return ingredient

@api_router.put("/ingredients/{ingredient_id}", response_model=Ingredient)
async def update_ingredient(ingredient_id: str, input: IngredientUpdate):
    update_data = {k: v for k, v in input.model_dump().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    # Recalculate price per unit if relevant fields changed
    existing = await db.ingredients.find_one({"id": ingredient_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    
    price = update_data.get('price_per_purchase', existing['price_per_purchase'])
    qty = update_data.get('purchase_qty', existing['purchase_qty'])
    update_data['price_per_unit'] = calculate_price_per_unit(price, qty)
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.ingredients.update_one({"id": ingredient_id}, {"$set": update_data})
    
    updated = await db.ingredients.find_one({"id": ingredient_id}, {"_id": 0})
    return updated

@api_router.delete("/ingredients/{ingredient_id}")
async def delete_ingredient(ingredient_id: str):
    result = await db.ingredients.delete_one({"id": ingredient_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    return {"message": "Ingredient deleted successfully"}

@api_router.get("/ingredient-categories")
async def get_ingredient_categories():
    categories = await db.ingredients.distinct("category")
    return categories if categories else ["General", "Spices", "Vegetables", "Meat", "Dairy", "Oils", "Packaging"]

# ========================
# INCOMING GOODS ENDPOINTS
# ========================

@api_router.post("/incoming-goods", response_model=IncomingGoods)
async def create_incoming_goods(input: IncomingGoodsCreate):
    goods_dict = input.model_dump()
    goods_obj = IncomingGoods(**goods_dict)
    
    # Calculate total amount
    total = sum(item.total_price for item in input.items)
    goods_obj.total_amount = round(total, 2)
    
    # Update ingredient stocks
    for item in input.items:
        await db.ingredients.update_one(
            {"id": item.ingredient_id},
            {"$inc": {"current_stock": item.quantity}}
        )
    
    doc = goods_obj.model_dump()
    await db.incoming_goods.insert_one(doc)
    return goods_obj

@api_router.get("/incoming-goods", response_model=List[IncomingGoods])
async def get_incoming_goods(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    supplier: Optional[str] = None
):
    query = {}
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    if supplier:
        query["supplier"] = {"$regex": supplier, "$options": "i"}
    
    goods = await db.incoming_goods.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return goods

@api_router.delete("/incoming-goods/{goods_id}")
async def delete_incoming_goods(goods_id: str):
    goods = await db.incoming_goods.find_one({"id": goods_id}, {"_id": 0})
    if not goods:
        raise HTTPException(status_code=404, detail="Incoming goods not found")
    
    # Reverse stock updates
    for item in goods.get('items', []):
        await db.ingredients.update_one(
            {"id": item['ingredient_id']},
            {"$inc": {"current_stock": -item['quantity']}}
        )
    
    await db.incoming_goods.delete_one({"id": goods_id})
    return {"message": "Incoming goods deleted successfully"}

# ========================
# PRODUCT ENDPOINTS
# ========================

@api_router.post("/products", response_model=Product)
async def create_product(input: ProductCreate):
    product_dict = input.model_dump()
    product_obj = Product(**product_dict)
    
    # Calculate costs
    total_cost, updated_ingredients = await calculate_product_costs(input.ingredients)
    product_obj.total_cost = total_cost
    product_obj.ingredients = updated_ingredients
    product_obj.profit = round(input.selling_price - total_cost, 2)
    product_obj.profit_margin = round((product_obj.profit / input.selling_price * 100) if input.selling_price > 0 else 0, 2)
    
    doc = product_obj.model_dump()
    await db.products.insert_one(doc)
    return product_obj

@api_router.get("/products", response_model=List[Product])
async def get_products(
    category: Optional[str] = None,
    search: Optional[str] = None
):
    query = {}
    if category:
        query["category"] = category
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    
    products = await db.products.find(query, {"_id": 0}).to_list(1000)
    return products

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, input: ProductUpdate):
    update_data = {k: v for k, v in input.model_dump().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    existing = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Recalculate if ingredients or price changed
    ingredients = update_data.get('ingredients', existing.get('ingredients', []))
    if isinstance(ingredients[0], dict) if ingredients else False:
        ingredients = [RecipeIngredient(**i) for i in ingredients]
    
    selling_price = update_data.get('selling_price', existing['selling_price'])
    total_cost, updated_ingredients = await calculate_product_costs(ingredients)
    
    update_data['ingredients'] = [i.model_dump() for i in updated_ingredients]
    update_data['total_cost'] = total_cost
    update_data['profit'] = round(selling_price - total_cost, 2)
    update_data['profit_margin'] = round((update_data['profit'] / selling_price * 100) if selling_price > 0 else 0, 2)
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.products.update_one({"id": product_id}, {"$set": update_data})
    
    updated = await db.products.find_one({"id": product_id}, {"_id": 0})
    return updated

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    result = await db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted successfully"}

@api_router.get("/product-categories")
async def get_product_categories():
    categories = await db.products.distinct("category")
    return categories if categories else ["Food", "Beverage", "Dessert", "Snack"]

# ========================
# SALES ENDPOINTS
# ========================

@api_router.post("/sales", response_model=Sale)
async def create_sale(input: SaleCreate):
    sale_dict = input.model_dump()
    sale_obj = Sale(**sale_dict)
    
    # Calculate totals
    total_revenue = sum(item.total_price for item in input.items)
    total_cost = sum(item.total_cost for item in input.items)
    total_profit = sum(item.profit for item in input.items)
    
    sale_obj.total_revenue = round(total_revenue, 2)
    sale_obj.total_cost = round(total_cost, 2)
    sale_obj.total_profit = round(total_profit, 2)
    
    # Deduct ingredient stocks based on product recipes
    for item in input.items:
        product = await db.products.find_one({"id": item.product_id}, {"_id": 0})
        if product:
            for ing in product.get('ingredients', []):
                await db.ingredients.update_one(
                    {"id": ing['ingredient_id']},
                    {"$inc": {"current_stock": -(ing['quantity'] * item.quantity)}}
                )
    
    doc = sale_obj.model_dump()
    await db.sales.insert_one(doc)
    return sale_obj

@api_router.get("/sales", response_model=List[Sale])
async def get_sales(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    query = {}
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    
    sales = await db.sales.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return sales

@api_router.delete("/sales/{sale_id}")
async def delete_sale(sale_id: str):
    sale = await db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    
    # Reverse stock deductions
    for item in sale.get('items', []):
        product = await db.products.find_one({"id": item['product_id']}, {"_id": 0})
        if product:
            for ing in product.get('ingredients', []):
                await db.ingredients.update_one(
                    {"id": ing['ingredient_id']},
                    {"$inc": {"current_stock": ing['quantity'] * item['quantity']}}
                )
    
    await db.sales.delete_one({"id": sale_id})
    return {"message": "Sale deleted successfully"}

# ========================
# DASHBOARD ENDPOINTS
# ========================

@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats():
    # Count totals
    total_ingredients = await db.ingredients.count_documents({})
    total_products = await db.products.count_documents({})
    total_sales = await db.sales.count_documents({})
    
    # Calculate revenue and costs from sales
    sales_pipeline = [
        {"$group": {
            "_id": None,
            "total_revenue": {"$sum": "$total_revenue"},
            "total_cost": {"$sum": "$total_cost"},
            "total_profit": {"$sum": "$total_profit"}
        }}
    ]
    sales_agg = await db.sales.aggregate(sales_pipeline).to_list(1)
    sales_data = sales_agg[0] if sales_agg else {"total_revenue": 0, "total_cost": 0, "total_profit": 0}
    
    # Calculate inventory value
    inv_pipeline = [
        {"$group": {
            "_id": None,
            "inventory_value": {"$sum": {"$multiply": ["$current_stock", "$price_per_unit"]}}
        }}
    ]
    inv_agg = await db.ingredients.aggregate(inv_pipeline).to_list(1)
    inventory_value = inv_agg[0]['inventory_value'] if inv_agg else 0
    
    # Count low stock items
    low_stock_items = await db.ingredients.count_documents({
        "$expr": {"$lte": ["$current_stock", "$min_stock"]}
    })
    
    # Calculate profit margin
    total_revenue = sales_data.get('total_revenue', 0)
    total_profit = sales_data.get('total_profit', 0)
    profit_margin = (total_profit / total_revenue * 100) if total_revenue > 0 else 0
    
    return DashboardStats(
        total_ingredients=total_ingredients,
        total_products=total_products,
        total_sales=total_sales,
        total_revenue=round(total_revenue, 2),
        total_cost=round(sales_data.get('total_cost', 0), 2),
        total_profit=round(total_profit, 2),
        inventory_value=round(inventory_value, 2),
        low_stock_items=low_stock_items,
        profit_margin=round(profit_margin, 2)
    )

@api_router.get("/dashboard/kpi")
async def get_dashboard_kpi():
    # Daily revenue (last 30 days)
    daily_pipeline = [
        {"$group": {
            "_id": "$date",
            "revenue": {"$sum": "$total_revenue"},
            "profit": {"$sum": "$total_profit"},
            "cost": {"$sum": "$total_cost"}
        }},
        {"$sort": {"_id": -1}},
        {"$limit": 30}
    ]
    daily_revenue = await db.sales.aggregate(daily_pipeline).to_list(30)
    daily_revenue = [{"date": d['_id'], "revenue": d['revenue'], "profit": d['profit'], "cost": d['cost']} for d in daily_revenue]
    
    # Top products by revenue
    top_products_pipeline = [
        {"$unwind": "$items"},
        {"$group": {
            "_id": "$items.product_name",
            "total_revenue": {"$sum": "$items.total_price"},
            "total_qty": {"$sum": "$items.quantity"},
            "total_profit": {"$sum": "$items.profit"}
        }},
        {"$sort": {"total_revenue": -1}},
        {"$limit": 5}
    ]
    top_products = await db.sales.aggregate(top_products_pipeline).to_list(5)
    top_products = [{"name": p['_id'], "revenue": p['total_revenue'], "qty": p['total_qty'], "profit": p['total_profit']} for p in top_products]
    
    # Cost breakdown by category
    cost_pipeline = [
        {"$group": {
            "_id": "$category",
            "total_value": {"$sum": {"$multiply": ["$current_stock", "$price_per_unit"]}}
        }},
        {"$sort": {"total_value": -1}}
    ]
    cost_breakdown = await db.ingredients.aggregate(cost_pipeline).to_list(10)
    cost_breakdown = [{"category": c['_id'], "value": round(c['total_value'], 2)} for c in cost_breakdown]
    
    # Profit by product category
    profit_pipeline = [
        {"$group": {
            "_id": "$category",
            "avg_margin": {"$avg": "$profit_margin"},
            "total_profit": {"$sum": "$profit"}
        }},
        {"$sort": {"total_profit": -1}}
    ]
    profit_by_category = await db.products.aggregate(profit_pipeline).to_list(10)
    profit_by_category = [{"category": p['_id'], "margin": round(p['avg_margin'], 2), "profit": round(p['total_profit'], 2)} for p in profit_by_category]
    
    return {
        "daily_revenue": daily_revenue,
        "top_products": top_products,
        "cost_breakdown": cost_breakdown,
        "profit_by_category": profit_by_category
    }

# ========================
# RECALCULATION ENDPOINT
# ========================

@api_router.post("/recalculate-all")
async def recalculate_all_costs():
    """Recalculate all product costs based on current ingredient prices"""
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    updated_count = 0
    
    for product in products:
        ingredients = [RecipeIngredient(**i) for i in product.get('ingredients', [])]
        total_cost, updated_ingredients = await calculate_product_costs(ingredients)
        selling_price = product['selling_price']
        profit = round(selling_price - total_cost, 2)
        profit_margin = round((profit / selling_price * 100) if selling_price > 0 else 0, 2)
        
        await db.products.update_one(
            {"id": product['id']},
            {"$set": {
                "ingredients": [i.model_dump() for i in updated_ingredients],
                "total_cost": total_cost,
                "profit": profit,
                "profit_margin": profit_margin,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        updated_count += 1
    
    return {"message": f"Recalculated costs for {updated_count} products"}

# ========================
# CATEGORY MANAGEMENT ENDPOINTS
# ========================

class CategoryBase(BaseModel):
    name: str
    type: str  # "ingredient" or "product"

class Category(CategoryBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

@api_router.get("/categories/{category_type}")
async def get_categories(category_type: str):
    """Get all categories for ingredient or product"""
    if category_type == "ingredient":
        # Get from dedicated collection + distinct from ingredients
        stored = await db.ingredient_categories.find({}, {"_id": 0}).to_list(100)
        stored_names = [c['name'] for c in stored]
        
        # Also get categories used in ingredients
        used = await db.ingredients.distinct("category")
        
        # Combine and dedupe
        all_cats = list(set(stored_names + used))
        if not all_cats:
            all_cats = ["General", "Spices", "Vegetables", "Meat", "Dairy", "Oils", "Packaging"]
        return sorted(all_cats)
    
    elif category_type == "product":
        stored = await db.product_categories.find({}, {"_id": 0}).to_list(100)
        stored_names = [c['name'] for c in stored]
        
        used = await db.products.distinct("category")
        
        all_cats = list(set(stored_names + used))
        if not all_cats:
            all_cats = ["Food", "Beverage", "Dessert", "Snack"]
        return sorted(all_cats)
    
    raise HTTPException(status_code=400, detail="Invalid category type")

@api_router.post("/categories/{category_type}")
async def create_category(category_type: str, input: CategoryBase):
    """Create a new category"""
    category = Category(name=input.name, type=category_type)
    
    if category_type == "ingredient":
        # Check if exists
        existing = await db.ingredient_categories.find_one({"name": input.name})
        if existing:
            raise HTTPException(status_code=400, detail="Category already exists")
        await db.ingredient_categories.insert_one(category.model_dump())
    elif category_type == "product":
        existing = await db.product_categories.find_one({"name": input.name})
        if existing:
            raise HTTPException(status_code=400, detail="Category already exists")
        await db.product_categories.insert_one(category.model_dump())
    else:
        raise HTTPException(status_code=400, detail="Invalid category type")
    
    return {"message": "Category created successfully", "name": input.name}

@api_router.delete("/categories/{category_type}/{category_name}")
async def delete_category(category_type: str, category_name: str):
    """Delete a category (only if not in use)"""
    if category_type == "ingredient":
        # Check if in use
        in_use = await db.ingredients.find_one({"category": category_name})
        if in_use:
            raise HTTPException(status_code=400, detail="Category is in use and cannot be deleted")
        await db.ingredient_categories.delete_one({"name": category_name})
    elif category_type == "product":
        in_use = await db.products.find_one({"category": category_name})
        if in_use:
            raise HTTPException(status_code=400, detail="Category is in use and cannot be deleted")
        await db.product_categories.delete_one({"name": category_name})
    else:
        raise HTTPException(status_code=400, detail="Invalid category type")
    
    return {"message": "Category deleted successfully"}

# ========================
# SALES REPORT ENDPOINTS
# ========================

@api_router.get("/reports/daily")
async def get_daily_report(date: Optional[str] = None):
    """Get daily sales report for sharing"""
    if not date:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Get sales for the date
    sales = await db.sales.find({"date": date}, {"_id": 0}).to_list(1000)
    
    total_revenue = sum(s.get('total_revenue', 0) for s in sales)
    total_cost = sum(s.get('total_cost', 0) for s in sales)
    total_profit = sum(s.get('total_profit', 0) for s in sales)
    total_transactions = len(sales)
    
    # Get product breakdown
    product_sales = {}
    for sale in sales:
        for item in sale.get('items', []):
            name = item.get('product_name', 'Unknown')
            if name not in product_sales:
                product_sales[name] = {'qty': 0, 'revenue': 0, 'profit': 0}
            product_sales[name]['qty'] += item.get('quantity', 0)
            product_sales[name]['revenue'] += item.get('total_price', 0)
            product_sales[name]['profit'] += item.get('profit', 0)
    
    products_list = [
        {'name': k, **v} for k, v in sorted(product_sales.items(), key=lambda x: -x[1]['revenue'])
    ]
    
    return {
        "date": date,
        "total_transactions": total_transactions,
        "total_revenue": total_revenue,
        "total_cost": total_cost,
        "total_profit": total_profit,
        "profit_margin": round((total_profit / total_revenue * 100) if total_revenue > 0 else 0, 2),
        "products": products_list,
        "sales": sales
    }

@api_router.get("/reports/period")
async def get_period_report(start_date: str, end_date: str):
    """Get sales report for a date range"""
    sales = await db.sales.find({
        "date": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(10000)
    
    total_revenue = sum(s.get('total_revenue', 0) for s in sales)
    total_cost = sum(s.get('total_cost', 0) for s in sales)
    total_profit = sum(s.get('total_profit', 0) for s in sales)
    
    # Daily breakdown
    daily_data = {}
    for sale in sales:
        d = sale.get('date')
        if d not in daily_data:
            daily_data[d] = {'revenue': 0, 'cost': 0, 'profit': 0, 'transactions': 0}
        daily_data[d]['revenue'] += sale.get('total_revenue', 0)
        daily_data[d]['cost'] += sale.get('total_cost', 0)
        daily_data[d]['profit'] += sale.get('total_profit', 0)
        daily_data[d]['transactions'] += 1
    
    daily_list = [{'date': k, **v} for k, v in sorted(daily_data.items())]
    
    return {
        "start_date": start_date,
        "end_date": end_date,
        "total_transactions": len(sales),
        "total_revenue": total_revenue,
        "total_cost": total_cost,
        "total_profit": total_profit,
        "profit_margin": round((total_profit / total_revenue * 100) if total_revenue > 0 else 0, 2),
        "daily_breakdown": daily_list
    }

# ========================
# EXPORT ENDPOINTS
# ========================

@api_router.get("/export/ingredients")
async def export_ingredients():
    """Export all ingredients data"""
    ingredients = await db.ingredients.find({}, {"_id": 0}).to_list(10000)
    return {"data": ingredients, "count": len(ingredients)}

@api_router.get("/export/products")
async def export_products():
    """Export all products data"""
    products = await db.products.find({}, {"_id": 0}).to_list(10000)
    return {"data": products, "count": len(products)}

@api_router.get("/export/sales")
async def export_sales(start_date: Optional[str] = None, end_date: Optional[str] = None):
    """Export sales data"""
    query = {}
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    
    sales = await db.sales.find(query, {"_id": 0}).to_list(10000)
    return {"data": sales, "count": len(sales)}

# ========================
# IMPORT ENDPOINTS
# ========================

class BulkIngredientImport(BaseModel):
    ingredients: List[IngredientCreate]

@api_router.post("/import/ingredients")
async def import_ingredients(input: BulkIngredientImport):
    """Bulk import ingredients"""
    imported = 0
    errors = []
    
    for ing_data in input.ingredients:
        try:
            ingredient_dict = ing_data.model_dump()
            ingredient_obj = Ingredient(**ingredient_dict)
            ingredient_obj.price_per_unit = calculate_price_per_unit(
                ing_data.price_per_purchase, ing_data.purchase_qty
            )
            
            # Check if exists by name
            existing = await db.ingredients.find_one({"name": ing_data.name})
            if existing:
                # Update existing
                await db.ingredients.update_one(
                    {"name": ing_data.name},
                    {"$set": {
                        **ingredient_obj.model_dump(),
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }}
                )
            else:
                await db.ingredients.insert_one(ingredient_obj.model_dump())
            imported += 1
        except Exception as e:
            errors.append({"name": ing_data.name, "error": str(e)})
    
    return {
        "message": f"Imported {imported} ingredients",
        "imported": imported,
        "errors": errors
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
