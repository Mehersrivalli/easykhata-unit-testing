// Factory fixtures for bill-related tests

export const createMockUser = (role = "flty_admin", name = "Admin User", id = "user101") => ({
  id,
  _id: id,
  name,
  role,
});

export const sampleProducts = [
  {
    _id: "p1",
    id: "p1",
    name: "Classic Chai Powder",
    rate: 100,
    description: "Premium blend",
    variants: [],
  },
  {
    _id: "p2",
    id: "p2",
    name: "Ginger Green Tea",
    rate: 150,
    description: "Infused leaves",
    variants: [
      { _id: "v1", name: "100g Pouch" },
      { _id: "v2", name: "250g Jar" },
    ],
  },
  {
    _id: "p3",
    id: "p3",
    name: "Herbal Detox Tea",
    rate: 200,
    description: "Ayurvedic herbs",
    variants: [],
  },
];

export const sampleSalespersons = [
  {
    _id: "sp1",
    id: "sp1",
    name: "Shop Alpha Central",
    role: "salesperson",
    isActive: true,
    assignedProducts: ["p1", "p2"],
  },
  {
    _id: "sp2",
    id: "sp2",
    name: "Shop Beta Express",
    role: "salesperson",
    isActive: true,
    assignedProducts: ["p1"],
  },
  {
    _id: "sp_empty",
    id: "sp_empty",
    name: "Shop Gamma (Empty)",
    role: "salesperson",
    isActive: true,
    assignedProducts: [],
  },
];

export const sampleCustomers = [
  {
    _id: "c1",
    id: "c1",
    name: "Aarav Sharma",
    phone: "9876543210",
    address: "MG Road, Indore",
    city: "Indore",
  },
  {
    _id: "c2",
    id: "c2",
    name: "Divya Nair",
    phone: "9123456789",
    address: "Park Street, Kolkata",
    city: "Kolkata",
  },
];

export const createSampleBill = (overrides = {}) => ({
  _id: "bill101",
  id: "bill101",
  billNumber: "FLTY000101",
  billDate: "2026-10-25T10:00:00.000Z",
  createdAt: "2026-10-25T10:00:00.000Z",
  status: "Due",
  customer: {
    _id: "c1",
    id: "c1",
    name: "Aarav Sharma",
    phone: "9876543210",
    address: "MG Road, Indore",
    city: "Indore",
  },
  customerName: "Aarav Sharma",
  customerPhone: "9876543210",
  customerAddress: "MG Road, Indore",
  items: [
    {
      productId: "p1",
      name: "Classic Chai Powder",
      quantity: 2,
      rate: 100,
      discount: 0,
      amount: 200,
    },
  ],
  totalAmount: 200,
  paidAmount: 50,
  dueAmount: 150,
  discount: 0,
  notes: "",
  payments: [
    {
      _id: "pay1",
      amount: 50,
      paymentDate: "2026-10-25T11:00:00.000Z",
      paymentMethod: "Cash",
      notes: "Advance cash",
    },
  ],
  salesperson: {
    _id: "sp1",
    id: "sp1",
    name: "Shop Alpha Central",
    role: "salesperson",
  },
  ...overrides,
});

