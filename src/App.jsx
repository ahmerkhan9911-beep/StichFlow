import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { ProtectedRoute } from './components/common';
import { Login, Register, Profile } from './pages/Account';
import { Dashboard } from './pages/Dashboard';
import { CustomerList, CustomerForm, CustomerDetails } from './pages/Customers';
import { TailorList, TailorForm, TailorDetails } from './pages/Tailors';
import { MeasurementList, MeasurementCreate, MeasurementDetails, MeasurementHistory, MeasurementGuide } from './pages/Measurements';
import { DesignList, DesignCreate, DesignDetails } from './pages/Designs';
import { OrderList, OrderCreate, OrderDetails, OrderEdit, OrderTracking } from './pages/Orders';
import { ProductionOverview, TailorAssignment, ProductionStatusQueue } from './pages/Production';
import { PaymentList, PaymentCreate, Invoice, InvoiceList } from './pages/Payments';
import Notifications from './pages/Notifications';
import Reports from './pages/Reports';

export default function App() {
  return (
    <Routes>
      <Route path="/Account/Login" element={<Login />} />
      <Route path="/Account/Register" element={<Register />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/Dashboard" element={<Dashboard />} />
        <Route path="/Dashboard/Index" element={<Dashboard />} />
        <Route path="/Profile" element={<Profile />} />
        <Route path="/Notifications" element={<Notifications />} />
        <Route path="/Dashboard/Alerts" element={<Notifications />} />

        {/* Customers */}
        <Route path="/Customers" element={<ProtectedRoute roles={['Admin', 'Tailor']}><CustomerList /></ProtectedRoute>} />
        <Route path="/Customers/Create" element={<ProtectedRoute roles={['Admin']}><CustomerForm /></ProtectedRoute>} />
        <Route path="/Customers/Edit/:id" element={<ProtectedRoute roles={['Admin']}><CustomerForm edit /></ProtectedRoute>} />
        <Route path="/Customers/Details/:id" element={<ProtectedRoute roles={['Admin', 'Tailor', 'Customer']}><CustomerDetails /></ProtectedRoute>} />

        {/* Tailors (Admin only) */}
        <Route path="/Tailors" element={<ProtectedRoute roles={['Admin']}><TailorList /></ProtectedRoute>} />
        <Route path="/Tailors/Create" element={<ProtectedRoute roles={['Admin']}><TailorForm /></ProtectedRoute>} />
        <Route path="/Tailors/Edit/:id" element={<ProtectedRoute roles={['Admin']}><TailorForm edit /></ProtectedRoute>} />
        <Route path="/Tailors/Details/:id" element={<ProtectedRoute roles={['Admin']}><TailorDetails /></ProtectedRoute>} />

        {/* Designs */}
        <Route path="/Designs" element={<DesignList />} />
        <Route path="/Designs/Create" element={<ProtectedRoute roles={['Admin']}><DesignCreate /></ProtectedRoute>} />
        <Route path="/Designs/Edit/:id" element={<ProtectedRoute roles={['Admin']}><DesignCreate edit /></ProtectedRoute>} />
        <Route path="/Designs/Details/:id" element={<DesignDetails />} />

        {/* Measurements */}
        <Route path="/Measurements" element={<MeasurementList />} />
        <Route path="/Measurements/Guide" element={<MeasurementGuide />} />
        <Route path="/Measurements/Create" element={<ProtectedRoute roles={['Admin', 'Customer']}><MeasurementCreate /></ProtectedRoute>} />
        <Route path="/Measurements/Details/:id" element={<MeasurementDetails />} />
        <Route path="/Measurements/History" element={<MeasurementHistory />} />

        {/* Orders */}
        <Route path="/Orders" element={<OrderList />} />
        <Route path="/Orders/Tracking" element={<OrderTracking />} />
        <Route path="/Orders/Create" element={<ProtectedRoute roles={['Admin', 'Customer']}><OrderCreate /></ProtectedRoute>} />
        <Route path="/Orders/Details/:id" element={<OrderDetails />} />
        <Route path="/Orders/Edit/:id" element={<ProtectedRoute roles={['Admin']}><OrderEdit /></ProtectedRoute>} />

        {/* Production */}
        <Route path="/Production" element={<ProtectedRoute roles={['Admin', 'Tailor']}><ProductionOverview /></ProtectedRoute>} />
        <Route path="/Production/Assignment" element={<ProtectedRoute roles={['Admin']}><TailorAssignment /></ProtectedRoute>} />
        <Route path="/Production/Status" element={<ProtectedRoute roles={['Admin', 'Tailor']}><ProductionStatusQueue /></ProtectedRoute>} />

        {/* Payments */}
        <Route path="/Payments" element={<ProtectedRoute roles={['Admin', 'Customer']}><PaymentList /></ProtectedRoute>} />
        <Route path="/Payments/Invoices" element={<ProtectedRoute roles={['Admin', 'Customer']}><InvoiceList /></ProtectedRoute>} />
        <Route path="/Payments/Create" element={<ProtectedRoute roles={['Admin']}><PaymentCreate /></ProtectedRoute>} />
        <Route path="/Payments/Invoice/:id" element={<ProtectedRoute roles={['Admin', 'Customer']}><Invoice /></ProtectedRoute>} />

        {/* Reports (Admin only) */}
        <Route path="/Reports" element={<ProtectedRoute roles={['Admin']}><Reports /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
