import {useEffect} from 'react';
import {BrowserRouter,Routes,Route,useLocation} from 'react-router-dom';
import {Header} from './components/layout/Header';
import {Footer} from './components/layout/Footer';
import {PageArtLayer} from './components/branding/PageArtLayer';
import {HomePage} from './pages/HomePage';
import {MenuPage} from './pages/MenuPage';
import {CartPage} from './pages/CartPage';
import {CheckoutPage} from './pages/CheckoutPage';
import {AdminPage} from './pages/AdminPage';
import {AccountPage} from './pages/AccountPage';
import {AboutPage} from './pages/AboutPage';
import {ContactPage} from './pages/ContactPage';
import {AccountDeletionPage,PrivacyPage} from './pages/LegalPage';
import {NotFoundPage} from './pages/NotFoundPage';
import {CartProvider} from './lib/cart';
import {AuthProvider} from './lib/auth';
import './App.css';
import './styles/redesign.css';
// Every route now starts at the top. /about and /contact used to render the
// homepage and scroll to an anchor inside it.
function ScrollPosition(){const {pathname}=useLocation();useEffect(()=>{window.scrollTo(0,0);},[pathname]);return null;}
// The admin panel is a staff tool, not a page of the storefront: it gets no
// customer header, cart badge, seasonal art or footer. Deciding that once here —
// rather than hiding the pieces inside AdminPage — is what keeps the two layouts
// from drifting into each other.
function Frame(){
 const {pathname}=useLocation();
 const isAdmin=pathname==='/admin'||pathname.startsWith('/admin/');
 return <div className={'app'+(isAdmin?' app--admin':'')}>
  {isAdmin?null:<Header/>}
  {isAdmin?null:<PageArtLayer/>}
  <main className="main-content" id="main-content" tabIndex={-1}><Routes><Route path="/" element={<HomePage/>}/><Route path="/menu" element={<MenuPage/>}/><Route path="/cart" element={<CartPage/>}/><Route path="/checkout" element={<CheckoutPage/>}/><Route path="/about" element={<AboutPage/>}/><Route path="/contact" element={<ContactPage/>}/><Route path="/privacy" element={<PrivacyPage/>}/><Route path="/account-deletion" element={<AccountDeletionPage/>}/><Route path="/orders" element={<AccountPage/>}/><Route path="/account" element={<AccountPage/>}/><Route path="/admin" element={<AdminPage/>}/><Route path="*" element={<NotFoundPage/>}/></Routes></main>
  {isAdmin?null:<Footer/>}
 </div>;
}
function App(){return <BrowserRouter><AuthProvider><CartProvider><ScrollPosition/><Frame/></CartProvider></AuthProvider></BrowserRouter>;}
export default App;
