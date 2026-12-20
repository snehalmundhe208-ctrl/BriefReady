import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F2EB] text-[#142131]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
