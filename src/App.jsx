import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { Login, Register } from './pages/Account';
import { Dashboard, Alerts } from './pages/Dashboard';
import { CustomerList, CustomerForm, CustomerDetails } from './pages/Customers';
import { MeasurementList, MeasurementCreate, MeasurementDetails, MeasurementHistory } from './pages/Measurements';
import { DesignList, DesignCreate, DesignDetails } from './pages/Designs';
import { OrderList, OrderCreate, OrderDetails, OrderEdit } from './pages/Orders';
import { ProductionOverview, ProductionQueue } from './pages/Production';
import { FitFixList, FitFixCreate, FitFixDetails } from './pages/FitFix';
import { PaymentList, PaymentCreate, Invoice } from './pages/Payments';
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
        <Route path="/Dashboard/Alerts" element={<Alerts />} />
        <Route path="/Customers" element={<CustomerList />} />
        <Route path="/Customers/Create" element={<CustomerForm />} />
        <Route path="/Customers/Edit/:id" element={<CustomerForm edit />} />
        <Route path="/Customers/Details/:id" element={<CustomerDetails />} />
        <Route path="/Measurements" element={<MeasurementList />} />
        <Route path="/Measurements/Create" element={<MeasurementCreate />} />
        <Route path="/Measurements/Details/:id" element={<MeasurementDetails />} />
        <Route path="/Measurements/History" element={<MeasurementHistory />} />
        <Route path="/Designs" element={<DesignList />} />
        <Route path="/Designs/Create" element={<DesignCreate />} />
        <Route path="/Designs/Details/:id" element={<DesignDetails />} />
        <Route path="/Orders" element={<OrderList />} />
        <Route path="/Orders/Create" element={<OrderCreate />} />
        <Route path="/Orders/Details/:id" element={<OrderDetails />} />
        <Route path="/Orders/Edit/:id" element={<OrderEdit />} />
        <Route path="/Production" element={<ProductionOverview />} />
        <Route path="/Production/Cutting" element={<ProductionQueue type="Cutting" />} />
        <Route path="/Production/Stitching" element={<ProductionQueue type="Stitching" />} />
        <Route path="/FitFix" element={<FitFixList />} />
        <Route path="/FitFix/Create" element={<FitFixCreate />} />
        <Route path="/FitFix/Details/:id" element={<FitFixDetails />} />
        <Route path="/Payments" element={<PaymentList />} />
        <Route path="/Payments/Create" element={<PaymentCreate />} />
        <Route path="/Payments/Invoice/:id" element={<Invoice />} />
        <Route path="/Reports" element={<Reports />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
