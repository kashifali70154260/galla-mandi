import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getPageMeta, isMarketingPage, normalizePath, SITE_URL } from './public-meta.js';

const id = __GA_ID__;
const enabled = /^G-[A-Z0-9]+$/.test(id);
const disableKey = 'ga-disable-' + id;
const choiceKey = 'galla-public-analytics-preference';
const preferenceEvent = 'galla-analytics-preference';
let initialized = false;

function getChoice() {
  try {
    const choice = localStorage.getItem(choiceKey);
    return choice === 'granted' || choice === 'denied' ? choice : null;
  } catch { return null; }
}

export function AnalyticsPreferences() {
  return enabled ? <button type="button" onClick={() => window.dispatchEvent(new Event(preferenceEvent))}>Manage analytics preference</button> : null;
}

export function trackPublicClick(name) {
  const path = normalizePath(window.location.pathname);
  if (!enabled || !isMarketingPage(path) || window[disableKey] !== false || !initialized) return;
  window.gtag?.('event', name, {
    send_to: id,
    page_location: window.location.origin + path,
    page_referrer: '',
    transport_type: 'beacon',
  });
}

// No analytics is initialized on login, signup, admin, or shop workspace routes.
export function PublicAnalytics() {
  const { pathname } = useLocation();
  const path = normalizePath(pathname);
  const [choice, setChoice] = useState(getChoice);
  const [showPreferences, setShowPreferences] = useState(false);
  useEffect(() => {
    const open = () => setShowPreferences(true);
    const update = (event) => {
      if (event.key === choiceKey || event.key === null) setChoice(getChoice());
    };
    window.addEventListener(preferenceEvent, open);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(preferenceEvent, open);
      window.removeEventListener('storage', update);
    };
  }, []);
  function choose(next) {
    if (next === 'denied') window[disableKey] = true;
    try { localStorage.setItem(choiceKey, next); } catch {}
    setChoice(next);
    setShowPreferences(false);
  }
  useEffect(() => {
    if (!enabled || !isMarketingPage(path) || choice !== 'granted') {
      if (enabled) window[disableKey] = true;
      return;
    }
    window[disableKey] = false;
    if (!initialized) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, page_referrer: '' });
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
      page_referrer: '',
    });
    return () => { window[disableKey] = true; };
  }, [path, choice]);
  if (!enabled || !isMarketingPage(path) || (choice && !showPreferences)) return null;
  return <aside className="analytics-preferences" aria-label="Analytics preferences">
    <p>We use Google Analytics to measure public-page visits and link clicks only with your permission. <a href="/privacy">Privacy policy</a></p>
    <div><button type="button" className="primary" onClick={() => choose('granted')}>Allow analytics</button><button type="button" onClick={() => choose('denied')}>Decline analytics</button></div>
  </aside>;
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
