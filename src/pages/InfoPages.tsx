import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitContactInquiry } from '../lib/firestoreApi';
import { buildWhatsAppUrl } from '../lib/format';
import { SocialLinks } from '../components/SocialLinks';
import { CV_EASE, PageHeaderReveal, RevealSection } from '../components/motion/MotionPrimitives';

export function AboutPage() {
  const { settings } = useApp();
  useEffect(() => {
    document.title = 'About Us – CoreVault Pakistan';
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <PageHeaderReveal className="space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold text-white font-display">
          About CoreVault
        </h1>
        <p className="text-base text-[#C5CBD5] leading-relaxed">
          {settings.tagline} CoreVault is a dedicated single-vendor hardware store in Pakistan specializing strictly in inspected second-hand desktop and laptop components.
        </p>
      </PageHeaderReveal>

      <RevealSection className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-[#1E2533] pt-8">
        <div className="space-y-2 rounded-lg border border-[#1E2533] bg-[#11151D]/70 p-6">
          <h2 className="text-lg font-semibold text-white">Second-Hand Hardware Only</h2>
          <p className="text-sm text-[#8A93A5] leading-relaxed">
            Every processor, graphics card, motherboard, memory kit, SSD, PSU, and internal laptop replacement part listed on CoreVault is owned and inspected directly by our store—no third-party sellers or unverified classifieds.
          </p>
        </div>
        <div className="space-y-2 rounded-lg border border-[#1E2533] bg-[#11151D]/70 p-6">
          <h2 className="text-lg font-semibold text-white">Honest Condition &amp; Testing Disclosure</h2>
          <p className="text-sm text-[#8A93A5] leading-relaxed">
            We explicitly separate physical condition grades from functional testing status and warranty terms so builders and repair technicians across Pakistan know exactly what they are purchasing before checkout.
          </p>
        </div>
      </RevealSection>

      <RevealSection delay={0.08} className="p-6 rounded-xl border border-[#232A38] bg-[#11151D] cv-card-glow flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white">Direct Support from {settings.city}</h3>
          <p className="text-xs text-[#8A93A5] mt-1">{settings.address}</p>
        </div>
        <a
          href={buildWhatsAppUrl(
            settings.whatsappDigits,
            'Assalam-o-Alaikum CoreVault, I have a question about your hardware store.'
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="cv-focus inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#2878FF] text-white text-sm font-medium hover:bg-[#1C66E6] whitespace-nowrap transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp {settings.whatsappDisplay}
        </a>
      </RevealSection>
    </div>
  );
}

export function ContactPage() {
  const { settings, toast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = 'Contact Us – CoreVault Pakistan';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitContactInquiry({ name, email, phone, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      toast('Message sent to CoreVault.', 'success');
    } catch {
      toast('Could not send your message. Please try WhatsApp instead.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <PageHeaderReveal className="lg:col-span-5 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white font-display">Contact Us</h1>
          <p className="text-sm text-[#8A93A5] leading-relaxed">
            Reach out for part compatibility checks, laptop screen/battery model matching, or dispatch status.
          </p>
        </div>

        <div className="space-y-3 text-sm border-t border-[#1E2533] pt-6">
          <div>
            <span className="text-xs text-[#8A93A5] block">WhatsApp Business</span>
            <a
              href={buildWhatsAppUrl(settings.whatsappDigits)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white font-medium hover:text-[#2878FF]"
            >
              {settings.whatsappDisplay}
            </a>
          </div>
          <div>
            <span className="text-xs text-[#8A93A5] block">Email</span>
            <span className="text-white">{settings.email}</span>
          </div>
          <div>
            <span className="text-xs text-[#8A93A5] block">Location</span>
            <span className="text-white">{settings.city}</span>
            <span className="block text-xs text-[#8A93A5]">{settings.address}</span>
          </div>
        </div>

        <div className="space-y-3 border-t border-[#1E2533] pt-6">
          <span className="text-xs font-medium uppercase tracking-wider text-[#8A93A5] block">
            Social Media
          </span>
          <SocialLinks size="md" />
          <p className="text-xs text-[#8A93A5] leading-relaxed">
            Follow CoreVault for tested used hardware stock updates, benchmarks, and build tips.
          </p>
        </div>
      </PageHeaderReveal>

      <RevealSection delay={0.06} className="lg:col-span-7 rounded-xl border border-[#232A38] bg-[#11151D] p-6">
        <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <motion.div
            key="contact-sent"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: CV_EASE }}
            className="py-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-white">Inquiry received</h2>
            <p className="text-sm text-[#C5CBD5]">
              Our team will respond to your email or phone number shortly.
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="text-xs text-[#2878FF] hover:underline"
            >
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="contact-form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: CV_EASE }}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[#C5CBD5]">Name *</label>
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C5CBD5]">Email *</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[#C5CBD5]">Phone / WhatsApp</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C5CBD5]">Subject *</label>
                <input
                  required
                  minLength={2}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#C5CBD5]">Message *</label>
              <textarea
                required
                minLength={5}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
              />
            </div>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={submitting}
              className="cv-focus px-5 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Sending...' : 'Send Message'}
            </motion.button>
          </motion.form>
        )}
        </AnimatePresence>
      </RevealSection>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'privacy' | 'terms' | 'returns' }) {
  const { settings } = useApp();

  useEffect(() => {
    const titles = {
      privacy: 'Privacy Policy – CoreVault',
      terms: 'Terms & Conditions – CoreVault',
      returns: 'Return & Warranty Policy – CoreVault',
    };
    document.title = titles[type];
  }, [type]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <PageHeaderReveal>
        <h1 className="text-3xl font-bold text-white font-display">
          {type === 'privacy'
            ? 'Privacy Policy'
            : type === 'terms'
            ? 'Terms & Conditions'
            : 'Return & Warranty Policy'}
        </h1>
      </PageHeaderReveal>

      <RevealSection className="space-y-4 text-sm text-[#C5CBD5] leading-relaxed border-t border-[#1E2533] pt-6">
        {type === 'returns' && (
          <>
            <p>{settings.returnPolicy}</p>
            <p>
              Checking warranty applies strictly to the duration stated on each individual product listing. Items marked “For Parts / Repair” or “Untested” are sold strictly as-is without return coverage.
            </p>
            <p>
              To initiate a claim, message CoreVault on WhatsApp at {settings.whatsappDisplay} with your order number and clear photographs/video of the issue.
            </p>
          </>
        )}

        {type === 'privacy' && (
          <>
            <p>
              CoreVault collects only the customer details required to fulfill hardware orders and respond to support inquiries: name, email address, phone number, city, and shipping address.
            </p>
            <p>
              Account authentication is managed through Google Sign-In. Customer profiles and order histories are strictly isolated so only you and authorized CoreVault staff can view your details.
            </p>
            <p>
              We do not sell or share your personal contact information with third-party advertisers.
            </p>
          </>
        )}

        {type === 'terms' && (
          <>
            <p>
              All products sold on CoreVault are genuine second-hand PC or laptop components priced in Pakistani Rupees (PKR). Availability is subject to real-time stock verification prior to dispatch.
            </p>
            <p>
              WhatsApp order inquiries generate a prefilled message only and do not constitute a confirmed sale or inventory reservation until confirmed separately by our staff.
            </p>
            <p>
              CoreVault reserves the right to cancel orders containing stock discrepancies, incomplete addresses, or unconfirmed payment details.
            </p>
          </>
        )}
      </RevealSection>
    </div>
  );
}
