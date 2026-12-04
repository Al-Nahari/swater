'use client';

import { useEffect } from 'react';

type DataLayerEvent = Record<string, unknown> & { event: string };

declare global {
  interface Window {
    dataLayer?: DataLayerEvent[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * يرصد نقرات الاتصال/الواتساب/البريد وإرسال النماذج ويدفع حدث `generate_lead`
 * إلى dataLayer. GTM أو gtag يمكنهما تحويله إلى تحويل في Google Ads / GA4
 * دون الحاجة لتعديل الكود مرة أخرى عند تغيير معرّفات التحويل.
 */
export default function ConversionTracker() {
  useEffect(() => {
    const push = (payload: DataLayerEvent) => {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(payload);
    };

    const handleClick = (event: MouseEvent) => {
      if (window.location.pathname.startsWith('/admin')) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.dataset.analytics === 'ignore') return;

      const href = anchor.getAttribute('href') ?? '';
      if (href.startsWith('tel:')) {
        push({ event: 'generate_lead', lead_type: 'phone', method: 'phone', link_url: href });
      } else if (/wa\.me|api\.whatsapp\.com/i.test(href)) {
        push({ event: 'generate_lead', lead_type: 'whatsapp', method: 'whatsapp', link_url: href });
      } else if (href.startsWith('mailto:')) {
        push({ event: 'generate_lead', lead_type: 'email', method: 'email', link_url: href });
      }
    };

    const handleSubmit = (event: Event) => {
      if (window.location.pathname.startsWith('/admin')) return;
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (form.dataset.analytics === 'ignore') return;
      push({
        event: 'generate_lead',
        lead_type: 'form',
        method: 'form',
        form_id: form.id || undefined,
        form_name: form.dataset.formName || undefined,
      });
    };

    document.addEventListener('click', handleClick, true);
    document.addEventListener('submit', handleSubmit, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('submit', handleSubmit, true);
    };
  }, []);

  return null;
}
