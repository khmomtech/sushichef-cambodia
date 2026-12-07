import {Link} from 'react-router-dom';
import {useI18n} from '../../lib/i18n';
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
  const {t}=useI18n();
  // Decorative art floats over every page, so there has to be a way out of it
  // that does not require the kitchen to end the campaign for everyone.
  // Both hooks run unconditionally — see the note in Header.tsx.
  const art=usePageArt();
  const hidden=useArtHidden();
  // `hidden` is read at render time, so switching decorations off also clears the
  // ones anchored in the header and footer.
  const footerArt=hidden?null:artFor(art,'footer');
  const toggle=()=>setArtHidden(!artHidden());

  return <footer className="footer" id="contact"><div className="container"><div className="footer__grid"><div className="footer__section"><BrandLogo/><p>{t('footerTagline')}<br/>{t('footerTagline2')}</p></div><div className="footer__section"><h3>{t('footerExplore')}</h3><ul><li><Link to="/menu">{t('navMenu')}</Link></li><li><Link to="/cart">{t('cart')}</Link></li><li><Link to="/orders">{t('footerOrders')}</Link></li><li><Link to="/account">{t('navAccount')}</Link></li><li><Link to="/about">{t('navAbout')}</Link></li><li><Link to="/privacy">{t('footerPrivacy')}</Link></li><li><Link to="/account-deletion">{t('footerDeleteAccount')}</Link></li></ul></div><div className="footer__section"><h3>{t('footerVisit')}</h3><p>{t('footerCity')}</p><p><Link to="/contact">{t('footerBranches')}</Link></p></div><div className="footer__section"><h3>{t('footerConnected')}</h3><p>{t('footerSocialPending')}</p><Link to="/admin" className="footer__staff">{t('footerStaff')}</Link></div></div><div className="footer__bottom"><p>© {year} Sushi Chef Cambodia</p><p>{t('footerPrices')}</p><button type="button" className="footer__art-toggle" onClick={toggle} aria-pressed={hidden}>{hidden?t('decorationsShow'):t('decorationsHide')}</button>{footerArt?<span className={'footer__art footer__art--'+footerArt.intensity} aria-hidden="true"><PageArtMotif motif={footerArt.motif} size={40} tight/></span>:null}</div></div></footer>;
}
