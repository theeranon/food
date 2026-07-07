// Mock data + config for the stock-clearance ordering prototype.
// Nothing here talks to a real backend — swap for API calls when this becomes real.

const CONFIG = {
  // 'invite_only'  -> only whitelisted phone numbers / invite codes may enter
  // 'public'       -> anyone may enter (future state once the shop wants to open up)
  accessMode: 'invite_only',
  storeName: 'คลังเคลียร์สต๊อก',
  storeTagline: 'อาหารทะเล-อาหารแปรรูปแช่แข็ง เคลียร์สต๊อกราคาพิเศษ',
  revenueGoal: 1000000,
  pairBonus: 15, // THB discount applied when a main item is bought together with one of its suggested pairs
};

const WHITELIST_CUSTOMERS = [
  { id: 'c1', name: 'คุณสมชาย (ร้านซีฟู้ดบางแสน)', phone: '0812345678', inviteCode: 'VIP001', tier: 'ค้าส่ง' },
  { id: 'c2', name: 'คุณสมหญิง', phone: '0898765432', inviteCode: 'VIP002', tier: 'ลูกค้าทั่วไป' },
  { id: 'c3', name: 'ร้านอาหารทะเลสุขใจ', phone: '0955512345', inviteCode: 'VIP003', tier: 'ค้าส่ง' },
];

const CATEGORIES = [
  { id: 'shrimp', name: 'กุ้ง', icon: '🦐' },
  { id: 'dumpling', name: 'เกี๊ยว / ติ่มซำ', icon: '🥟' },
  { id: 'soup', name: 'น้ำซุป', icon: '🍲' },
  { id: 'meat', name: 'เนื้อสัตว์แปรรูป', icon: '🥩' },
  { id: 'veggie', name: 'ผัก/อื่นๆ แช่แข็ง', icon: '🥦' },
];

const PRODUCTS = [
  { id: 'p1', name: 'กุ้งเกี๊ยว', category: 'dumpling', size: '500 กรัม', unit: 'ถุง', stock: 18, priceNormal: 150, priceClearance: 89, icon: '🥟', pairWith: ['p3', 'p4'] },
  { id: 'p2', name: 'กุ้งดิบแกะเปลือก', category: 'shrimp', size: '500 กรัม', unit: 'ถุง', stock: 9, priceNormal: 220, priceClearance: 159, icon: '🦐', pairWith: ['p3', 'p4', 'p6'] },
  { id: 'p3', name: 'น้ำซุปหมาล่า', category: 'soup', size: '400 กรัม', unit: 'ถุง', stock: 25, priceNormal: 89, priceClearance: 59, icon: '🌶️', pairWith: ['p1', 'p2', 'p5'] },
  { id: 'p4', name: 'น้ำซุปต้มยำทะเล', category: 'soup', size: '400 กรัม', unit: 'ถุง', stock: 30, priceNormal: 79, priceClearance: 49, icon: '🍲', pairWith: ['p1', 'p2', 'p5'] },
  { id: 'p5', name: 'ลูกชิ้นกุ้ง', category: 'shrimp', size: '300 กรัม', unit: 'ถุง', stock: 14, priceNormal: 99, priceClearance: 69, icon: '🍡', pairWith: ['p3', 'p4'] },
  { id: 'p6', name: 'เกี๊ยวซ่าหมู', category: 'dumpling', size: '400 กรัม', unit: 'ถุง', stock: 20, priceNormal: 120, priceClearance: 79, icon: '🥟', pairWith: ['p3', 'p4', 'p7'] },
  { id: 'p7', name: 'หมูสไลซ์แช่แข็ง', category: 'meat', size: '500 กรัม', unit: 'ถุง', stock: 12, priceNormal: 130, priceClearance: 95, icon: '🥩', pairWith: ['p3', 'p4'] },
  { id: 'p8', name: 'ผักรวมแช่แข็ง', category: 'veggie', size: '400 กรัม', unit: 'ถุง', stock: 40, priceNormal: 45, priceClearance: 29, icon: '🥦', pairWith: ['p3', 'p4', 'p1', 'p6'] },
];

// Preset packages/promotions.
// audience: 'all' = visible to every customer, or an array of customer ids = personal/targeted promo.
const PACKAGES = [
  { id: 'pkg1', name: 'ชุดหมาล่าโฮมเมด', items: ['p1', 'p3', 'p5'], pricePackage: 179, audience: 'all' },
  { id: 'pkg2', name: 'ชุดต้มยำทะเลจัดเต็ม', items: ['p2', 'p4', 'p5'], pricePackage: 249, audience: 'all' },
  { id: 'pkg3', name: 'ชุดพิเศษเฉพาะคุณสมชาย', items: ['p2', 'p3', 'p7'], pricePackage: 299, audience: ['c1'] },
];

// Placeholder delivery/pickup time slots — the source sketch had numbers (10/20/30/45 min, 250/300 THB)
// whose exact meaning wasn't clear; modelled here as delivery speed tiers with a minimum order per tier.
// Confirm the real rule with the shop owner and adjust.
const DELIVERY_SLOTS = [
  { id: 'slot1', label: 'ด่วนพิเศษ 10 นาที', minOrder: 250, extraFee: 39 },
  { id: 'slot2', label: 'ด่วน 20 นาที', minOrder: 250, extraFee: 19 },
  { id: 'slot3', label: 'ปกติ 30 นาที (ราคาพิเศษ)', minOrder: 300, extraFee: 0 },
  { id: 'slot4', label: 'ประหยัด 45 นาที', minOrder: 0, extraFee: 0 },
];

function findProduct(id) {
  return PRODUCTS.find((p) => p.id === id);
}
