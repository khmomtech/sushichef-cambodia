import {Link} from 'react-router-dom';
import {BrandLogo} from '../branding/BrandLogo';
import {PageArtMotif} from '../branding/Motifs';
import {artHidden,setArtHidden,useArtHidden} from '../../lib/artPref';
import {artFor,usePageArt} from '../../lib/pageArt';

/**
 * Copy note: this footer used to say "Website preview", "Sample menu" and "No
 * live orders or payments". The menu is now read live from the kitchen's
 * database, so those lines were untrue. What is still a preview is the checkout,
 * and that is what the footer says instead.
 *
 * "Visit us" used to send the customer off to look somewhere else. It now links
 * to the page that actually holds the addresses, hours and map.
 */
const year=new Date().getFullYear();
export function Footer(){
  // Decorative art floats over every page, so there has to be a way out of it
  // that does not require the kitchen to end the campaign for everyone.
  // Both hooks run unconditionally — see the note in Header.tsx.
  const art=usePageArt();
  const hidden=useArtHidden();
  // `hidden` is read at render time, so switching decorations off also clears the
  // ones anchored in the header and footer.
  const footerArt=hidden?null:artFor(art,'footer');
  const toggle=()=>setArtHidden(!artHidden());

  return <footer className="footer" id="contact"><div className="container"><div className="footer__grid"><div className="footer__section"><BrandLogo/><p>Japanese cuisine in Cambodia.<br/>Sushi, rolls and warm dishes across four Phnom Penh branches.</p></div><div className="footer__section"><h3>Explore</h3><ul><li><Link to="/menu">Menu</Link></li><li><Link to="/cart">Cart</Link></li><li><Link to="/orders">Orders</Link></li><li><Link to="/account">My account</Link></li><li><Link to="/about">Our story</Link></li></ul></div><div className="footer__section"><h3>Visit us</h3><p>Phnom Penh, Cambodia</p><p><Link to="/contact">Branch addresses, opening hours and the map →</Link></p></div><div className="footer__section"><h3>Stay connected</h3><p>Official social links will appear here once confirmed.</p><Link to="/admin" className="footer__staff">Staff sign-in</Link></div></div><div className="footer__bottom"><p>© {year} Sushi Chef Cambodia</p><p>Menu prices are live · pay in cash on delivery or collection</p><button type="button" className="footer__art-toggle" onClick={toggle} aria-pressed={hidden}>{hidden?'Show decorations':'Hide decorations'}</button>{footerArt?<span className={'footer__art footer__art--'+footerArt.intensity} aria-hidden="true"><PageArtMotif motif={footerArt.motif} size={40} tight/></span>:null}</div></div></footer>;
}
