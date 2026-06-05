import React, { useState } from 'react';

const faqs = [
  {
    q: 'How do I book a service?',
    a: 'Go to the Book page, select your service, choose your address and preferred time slot, then confirm your booking.',
  },
  {
    q: 'Are technicians verified?',
    a: 'Yes. Every technician is background-verified and approved before they are listed on the platform.',
  },
  {
    q: 'Can I cancel or reschedule a booking?',
    a: 'Yes. You can manage your booking from your dashboard before the scheduled visit time.',
  },
  {
    q: 'When do I make payment?',
    a: 'Payment is made securely through the app after your booking is confirmed.',
  },
  {
    q: 'Is there a service warranty?',
    a: 'Yes. Most services come with a warranty period. The exact duration appears during booking.',
  },
];

function FAQItem({ item, isOpen, onToggle }) {
  return (
    <div
      style={{
        border: '1px solid #1e2330',
        background: '#131720',
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      <button
        onClick={onToggle}
        style={{
          width: '100%',
          textAlign: 'left',
          background: 'transparent',
          color: '#fff',
          padding: '1rem 1.1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 15,
          fontWeight: 600,
        }}
      >
        <span>{item.q}</span>
        <span style={{ color: '#f5a623', fontSize: 20, lineHeight: 1 }}>{isOpen ? '−' : '+'}</span>
      </button>

      {isOpen && (
        <div style={{ borderTop: '1px solid #1e2330', padding: '0.9rem 1.1rem 1.1rem', color: '#b8bec9', fontSize: 14, lineHeight: 1.6 }}>
          {item.a}
        </div>
      )}
    </div>
  );
}

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div
          style={{
            display: 'inline-block',
            background: '#221f14',
            border: '1px solid #f5a623',
            borderRadius: 20,
            padding: '4px 14px',
            fontSize: 12,
            color: '#f5a623',
            marginBottom: 14,
          }}
        >
          Help Center
        </div>
        <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', marginBottom: 8 }}>Frequently Asked Questions</h1>
        <p style={{ color: '#888', fontSize: 14 }}>
          Quick answers about bookings, payments, technicians, and support.
        </p>
      </div>

      <div style={{ display: 'grid', gap: 10 }}>
        {faqs.map((item, idx) => (
          <FAQItem
            key={item.q}
            item={item}
            isOpen={openIndex === idx}
            onToggle={() => setOpenIndex(openIndex === idx ? -1 : idx)}
          />
        ))}
      </div>
    </div>
  );
}
