import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getPageMeta, isMarketingPage, normalizePath, SITE_URL } from './public-meta.js';

const id = __GA_ID__;
const enabled = /^G-[A-Z0-9]+$/.test(id);
const disableKey = 'ga-disable-' + id;
let initialized = false;

export function trackPublicClick(name) {
  const path = normalizePath(window.location.pathname);
  if (!enabled || !isMarketingPage(path)) return;
  window.gtag?.('event', name, {
    send_to: id,
    page_location: window.location.origin + path,
    transport_type: 'beacon',
  });
}

// No analytics is initialized on login, signup, admin, or shop workspace routes.
export function PublicAnalytics() {
  const { pathname } = useLocation();
  const path = normalizePath(pathname);
  useEffect(() => {
    if (!enabled || !isMarketingPage(path)) {
      if (enabled) window[disableKey] = true;
      return;
    }
    window[disableKey] = false;
    if (!initialized) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, { send_page_view: false, allow_ad_personalization_signals: false });
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
      document.head.appendChild(script);
      initialized = true;
    }
    window.gtag('event', 'page_view', {
      send_to: id,
      page_title: getPageMeta(path).title,
      page_location: window.location.origin + path,
    });
    return () => { window[disableKey] = true; };
  }, [path]);
  return null;
}

export function PageMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = normalizePath(pathname);
    const meta = getPageMeta(path);
    document.title = meta.title;
    function setMeta(name, content) {
      let element = document.head.querySelector('meta[name="' + name + '"]');
      if (!element) {
        element = document.createElement('meta');
        element.name = name;
        document.head.appendChild(element);
      }
      element.content = content;
    }
    setMeta('description', meta.description);
    setMeta('robots', meta.index ? 'index, follow' : 'noindex, nofollow');
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (meta.index) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = SITE_URL + path;
    } else canonical?.remove();
  }, [pathname]);
  return null;
}
