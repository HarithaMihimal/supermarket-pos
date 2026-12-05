export type Product = {
  product_id: number;
  name: string;
  barcode: string;
  selling_price: string;
  cost_price: string;
  category: string | null;
  category_id: number | null;
  quantity: string;
  is_new: boolean;
};

export type CartItem = Product & { cartQuantity: number };

export type InventoryItem = {
  inventory_id: number;
  product_id: number;
  name: string;
  barcode: string;
  category: string | null;
  quantity: string;
  reorder_level: string;
  low_stock: boolean;
};

export type StockAlert = {
  product_id: number;
  name: string;
  barcode: string;
  quantity: string;
  reorder_level: string;
  severity: 'out_of_stock' | 'low_stock';
};

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'store_credit';
export type UserRole = 'admin' | 'manager' | 'cashier';
export type User = {
  userId: number;
  branchId: number;
  branchName: string;
  fullName: string;
  email: string;
  role: UserRole;
};

export type ManagementReports = {
  from: string;
  to: string;
  group_by: 'day' | 'month';
  sales: { period: string; transaction_count: number; gross_sales: string; refunds: string; net_sales: string }[];
  profit: { period: string; gross_profit_estimate: string }[];
  cashiers: { user_id: number; cashier: string; transaction_count: number; gross_sales: string; refunds: string; net_sales: string; gross_profit_estimate: string }[];
  inventory: {
    items: { product_id: number; name: string; barcode: string; quantity: string; cost_price: string; selling_price: string; cost_value: string; retail_value: string }[];
    total_cost_value: string;
    total_retail_value: string;
  };
  profit_basis: string;
  tax_report: { available: boolean; message: string };
};

export type SaleRecord = {
  sale_id: number;
  total_amount: string;
  discount_amount?: string;
  loyalty_discount_amount?: string;
  promotion_name?: string | null;
  status: string;
  created_at: string;
  cashier: string;
  amount_paid: string;
  change_amount: string;
  payment_method: PaymentMethod;
  item_count: number;
  payment_reference?: string | null;
};

export type SaleDetail = SaleRecord & {
  branch_id: number;
  cashier_email: string;
  payment_id: number;
  paid_at: string;
  items: {
    sale_item_id: number;
    product_id: number;
    name: string;
    barcode: string;
    quantity: string;
    unit_price: string;
    subtotal: string;
  }[];
};

export type ReturnResult = {
  return_id: number;
  sale_id: number;
  refund_amount: string;
  refund_method: PaymentMethod;
  reason: string;
  created_at: string;
  items: { sale_item_id: number; quantity: number; refund: number }[];
};

export type View =
  | 'dashboard'
  | 'checkout'
  | 'inventory'
  | 'sales'
  | 'returns'
  | 'purchases'
  | 'reports'
  | 'branches'
  | 'transfers'
  | 'customers'
  | 'promotions';

export type Promotion = {
  promotion_id: number;
  name: string;
  coupon_code: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: string;
  minimum_subtotal: string;
  maximum_discount: string | null;
  usage_limit: number | null;
  usage_count: number;
  starts_at: string;
  ends_at: string;
  active: boolean;
};

export type PromotionQuote = {
  promotion_id: number | null;
  name: string | null;
  coupon_code: string | null;
  discount_amount: number;
  subtotal: number;
  total: number;
};

export type Branch = { branch_id: number; name: string; address: string | null };
export type BranchUser = { user_id: number; full_name: string; email: string; role: 'manager' | 'cashier'; created_at: string };
export type StockTransfer = {
  transfer_id: number;
  source_branch: string;
  destination_branch: string;
  note: string | null;
  created_at: string;
  transferred_by: string;
  items: { product_id: number; product_name: string; quantity: string }[];
};

export type Customer = {
  customer_id: number;
  full_name: string;
  phone: string | null;
  email: string | null;
  loyalty_points: number;
  credit_limit: string;
  account_balance: string;
  active: boolean;
};

export type CustomerTransaction = {
  transaction_id: number;
  transaction_type: 'sale' | 'payment' | 'loyalty_earn' | 'loyalty_redeem' | 'adjustment';
  amount_delta: string;
  points_delta: number;
  note: string | null;
  created_at: string;
  created_by_name: string | null;
};

export type Supplier = { supplier_id: number; name: string; contact_name: string | null; email: string | null; phone: string | null };
export type PurchaseOrder = {
  purchase_order_id: number;
  supplier_name: string;
  status: string;
  order_date: string;
  expected_date: string | null;
  total_cost: string;
  item_quantity: string;
  received_quantity: string;
};

export type PurchaseOrderDetail = PurchaseOrder & {
  items: {
    purchase_order_item_id: number;
    product_id: number;
    product_name: string;
    barcode: string;
    ordered_quantity: string;
    received_quantity: string;
    remaining_quantity: number;
    unit_cost: string;
  }[];
};

export type ShopSettings = {
  branch_id: number;
  name: string;
  address: string;
  phone: string;
  email: string;
  tax_id: string;
  currency: string;
  receipt_footer: string;
  default_reorder_level: number;
};

export type ProductForm = {
  name: string;
  barcode: string;
  category_id: string;
  cost_price: string;
  selling_price: string;
  initial_quantity: string;
  reorder_level: string;
};

export type DashboardData = {
  date: string;
  summary: { total_sales: string; total_profit: string; transaction_count: number };
  payments: { cash: string; card: string; bank_transfer: string };
  low_stock: { product_id: number; name: string; barcode: string; quantity: string; reorder_level: string }[];
  best_selling: { product_id: number; name: string; barcode: string; quantity_sold: string; sales_amount: string }[];
};

export type ReturnableSale = {
  sale_id: number;
  total_amount: string;
  status: string;
  created_at: string;
  cashier: string;
  payment_method: PaymentMethod;
  items: {
    sale_item_id: number;
    product_id: number;
    name: string;
    barcode: string;
    sold_quantity: string;
    returned_quantity: string;
    returnable_quantity: number;
    unit_price: string;
    subtotal: string;
  }[];
};
