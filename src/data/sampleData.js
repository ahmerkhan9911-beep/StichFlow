// In-memory demo data (port of Data/SampleData.cs). Dates are 'yyyy-MM-dd' strings, relative to today.
import { daysFromToday as d } from '../utils';

export const STATUSES = ['Pending', 'Confirmed', 'Cutting', 'Stitching', 'Fitting', 'Alteration', 'Ready', 'Delivered'];
export const GARMENTS = ['Shalwar Kameez', 'Kurta', 'Sherwani', 'Waistcoat', 'Three-Piece Suit', 'Business Suit', 'Lehenga', 'Shirt', 'Trouser'];
export const TAILORS = ['Master Rashid', 'Imran', 'Salman', 'Nadia'];
export const METHODS = ['Cash', 'Bank Transfer', 'JazzCash', 'Easypaisa', 'Card'];
export const ROLES = ['Admin', 'Manager', 'Tailor', 'Receptionist'];

const C = (id, name, phone, email, address, ago, notes) => ({ id, name, phone, email, address, registeredOn: d(-ago), notes });
const M = (id, customerId, garmentType, ago, version, Shoulder, Chest, Waist, Hips, SleeveLength, ShirtLength, TrouserLength, Neck, Armhole, notes) =>
  ({ id, customerId, garmentType, measurementDate: d(-ago), version, Shoulder, Chest, Waist, Hips, SleeveLength, ShirtLength, TrouserLength, Neck, Armhole, customMeasurements: '', notes });
const D = (id, name, category, fabric, color, colorHex, styleDescription, specialInstructions) =>
  ({ id, name, category, fabric, color, colorHex, styleDescription, specialInstructions, imageUrl: null });
const O = (id, customerId, garmentType, designId, ordAgo, delIn, totalAmount, advancePayment, status, assignedTailor, specialInstructions = '') =>
  ({ id, orderNumber: 'ORD-' + (1000 + id), customerId, garmentType, designId, orderDate: d(-ordAgo), deliveryDate: d(delIn), totalAmount, advancePayment, status, assignedTailor, specialInstructions });
const P = (id, orderId, amount, method, ago, note) => ({ id, orderId, amount, method, paymentDate: d(-ago), note });

export const seed = () => ({
  users: [
    { fullName: 'Hamza Rafiq', email: 'admin@stitchflow.pk', password: 'Admin@123', role: 'Admin' },
    { fullName: 'Aysha Iftikhar', email: 'manager@stitchflow.pk', password: 'Manager@123', role: 'Manager' },
    { fullName: 'Master Rashid', email: 'tailor@stitchflow.pk', password: 'Tailor@123', role: 'Tailor' },
    { fullName: 'Sara Front Desk', email: 'reception@stitchflow.pk', password: 'Desk@123', role: 'Receptionist' },
  ],
  customers: [
    C(1, 'Ali Raza', '0300-1234567', 'ali.raza@example.com', 'House 12, Gulberg III, Lahore', 220, 'Prefers loose fit. Regular customer.'),
    C(2, 'Fatima Noor', '0321-7654321', 'fatima.noor@example.com', '45-B, DHA Phase 5, Lahore', 180, 'Likes embroidered necklines.'),
    C(3, 'Usman Tariq', '0333-9988776', 'usman.tariq@example.com', 'Street 7, Model Town, Lahore', 150, 'Wedding sherwani order.'),
    C(4, 'Sana Malik', '0345-1122334', 'sana.malik@example.com', 'Block C, Johar Town, Lahore', 120, ''),
    C(5, 'Bilal Ahmed', '0301-5566778', 'bilal.ahmed@example.com', 'Main Boulevard, Bahria Town, Lahore', 95, 'Corporate client - business suits.'),
    C(6, 'Hira Shahid', '0312-4455667', 'hira.shahid@example.com', 'Askari 10, Lahore Cantt', 70, 'Bridal outfits.'),
    C(7, 'Zain Abbas', '0322-8899001', 'zain.abbas@example.com', 'Wapda Town, Lahore', 40, ''),
    C(8, 'Maryam Khan', '0310-2233445', 'maryam.khan@example.com', 'Faisal Town, Lahore', 15, 'Referred by Fatima Noor.'),
  ],
  measurements: [
    M(1, 1, 'Shalwar Kameez', 200, 1, 18, 40, 34, 40, 24, 42, 40, 15.5, 20, 'First measurement.'),
    M(2, 1, 'Shalwar Kameez', 12, 2, 18.5, 41, 35.5, 41, 24, 42, 40, 15.5, 20.5, 'Gained a little weight - waist updated.'),
    M(3, 2, 'Three-Piece Suit', 150, 1, 15, 36, 30, 38, 22, 38, 38, 13, 17, ''),
    M(4, 3, 'Sherwani', 90, 1, 19, 42, 36, 42, 25, 44, 41, 16, 21, 'Wedding fit - slightly relaxed.'),
    M(5, 4, 'Waistcoat', 60, 1, 16, 37, 31, 39, 0, 25, 0, 14, 18, ''),
    M(6, 5, 'Business Suit', 80, 1, 18, 41, 36, 41, 25, 30, 42, 16, 21, ''),
  ],
  designs: [
    D(1, 'Classic Shalwar Kameez', 'Shalwar Kameez', 'Wash & Wear', 'Off White', '#E9E2D3', 'Straight cut, collar with cuff buttons.', 'Double stitched seams.'),
    D(2, 'Embroidered Lawn Three-Piece', 'Three-Piece Suit', 'Lawn', 'Sage Green', '#8FA58B', 'Embroidered neckline with chiffon dupatta.', 'Match thread to dupatta border.'),
    D(3, 'Royal Wedding Sherwani', 'Sherwani', 'Jamawar', 'Deep Maroon', '#6E1F2E', 'High collar, gold buttons, contrast piping.', 'Lining in silk.'),
    D(4, 'Formal Waistcoat', 'Waistcoat', 'Wool Blend', 'Charcoal', '#3A3F4B', 'Five button, notch lapel.', ''),
    D(5, 'Bridal Lehenga', 'Lehenga', 'Raw Silk', 'Rose Gold', '#C98F86', 'Heavy zardozi work, flared skirt.', 'Two fittings required.'),
    D(6, 'Slim Fit Business Suit', 'Business Suit', 'Italian Wool', 'Navy', '#18243A', 'Two-button slim fit jacket and tapered trouser.', 'Peak lapel.'),
  ],
  orders: [
    O(1, 1, 'Shalwar Kameez', 1, 12, -1, 6500, 3000, 'Stitching', 'Imran', 'Collar needs extra stiffening.'),
    O(2, 2, 'Three-Piece Suit', 2, 9, 1, 12000, 6000, 'Fitting', 'Nadia', 'Trial scheduled tomorrow.'),
    O(3, 3, 'Sherwani', 3, 20, 10, 45000, 20000, 'Cutting', 'Master Rashid', 'Wedding on the 25th.'),
    O(4, 4, 'Waistcoat', 4, 6, 5, 8500, 4000, 'Confirmed', 'Salman'),
    O(5, 5, 'Business Suit', 6, 15, 0, 28000, 15000, 'Ready', 'Master Rashid', 'Deliver before noon.'),
    O(6, 6, 'Lehenga', 5, 25, -3, 55000, 25000, 'Delivered', 'Nadia'),
    O(7, 7, 'Kurta', 1, 3, 7, 4500, 1500, 'Pending', null),
    O(8, 8, 'Shalwar Kameez', 1, 18, -8, 7000, 3000, 'Delivered', 'Imran'),
    O(9, 1, 'Waistcoat', 4, 10, 2, 9000, 5000, 'Alteration', 'Salman', 'Waist loosened after fitting.'),
    O(10, 2, 'Kurta', 2, 30, -15, 5000, 2000, 'Delivered', 'Imran'),
  ],
  payments: [
    P(1, 1, 3000, 'Cash', 12, 'Advance'), P(2, 2, 6000, 'JazzCash', 9, 'Advance'), P(3, 3, 20000, 'Bank Transfer', 20, 'Advance'),
    P(4, 4, 4000, 'Cash', 6, 'Advance'), P(5, 5, 15000, 'Card', 15, 'Advance'), P(6, 5, 8000, 'Cash', 4, 'Second installment'),
    P(7, 6, 25000, 'Bank Transfer', 25, 'Advance'), P(8, 6, 30000, 'Bank Transfer', 3, 'Final payment'),
    P(9, 7, 1500, 'Easypaisa', 3, 'Advance'), P(10, 8, 3000, 'Cash', 18, 'Advance'), P(11, 8, 4000, 'Cash', 8, 'Final payment'),
    P(12, 9, 5000, 'Cash', 10, 'Advance'), P(13, 10, 2000, 'Cash', 30, 'Advance'), P(14, 10, 3000, 'Cash', 15, 'Final payment'),
  ],
  fitFixIssues: [
    { id: 1, orderId: 9, description: 'Waistcoat too tight at waist.', originalMeasurement: 'Waist 31 in', revisedMeasurement: 'Waist 32.5 in', reason: 'Customer fit preference', assignedTailor: 'Salman', status: 'In Progress', reportedOn: d(-3), completedOn: null },
    { id: 2, orderId: 2, description: 'Sleeves 1 inch too long.', originalMeasurement: 'Sleeve 22 in', revisedMeasurement: 'Sleeve 21 in', reason: 'Stitching error', assignedTailor: 'Nadia', status: 'Reported', reportedOn: d(-1), completedOn: null },
    { id: 3, orderId: 8, description: 'Kameez length shortened.', originalMeasurement: 'Length 42 in', revisedMeasurement: 'Length 41 in', reason: 'Customer request', assignedTailor: 'Imran', status: 'Completed', reportedOn: d(-12), completedOn: d(-10) },
  ],
});

export const ACTIVITIES = [
  { icon: 'bi-cash-coin', text: 'Payment of Rs. 8,000 received for ORD-1005', time: '2 hours ago' },
  { icon: 'bi-scissors', text: 'Cutting started for ORD-1003 (Sherwani)', time: '5 hours ago' },
  { icon: 'bi-person-plus', text: 'New customer Maryam Khan registered', time: 'Yesterday' },
  { icon: 'bi-rulers', text: 'Measurements updated (v2) for Ali Raza', time: '12 days ago' },
  { icon: 'bi-wrench-adjustable', text: 'FitFix issue reported for ORD-1002', time: 'Yesterday' },
  { icon: 'bi-bag-check', text: 'ORD-1006 delivered to Hira Shahid', time: '3 days ago' },
];
