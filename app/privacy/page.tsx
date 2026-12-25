"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Link from "next/link";
import { motion } from "motion/react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen font-sans bg-pink-50/30">
      <Navbar />

      <main className="pt-32 pb-16 px-6 lg:px-12">
        <div className="max-w-4xl mx-auto bg-white rounded-3xl p-8 md:p-12 shadow-xl shadow-pink-100/50 border border-pink-100">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-gray-900 mb-8 text-center">
              Privacy <span className="text-pink-600">Policy</span>
            </h1>

            <div className="prose prose-pink prose-lg max-w-none text-gray-600 leading-relaxed">
              <p className="lead text-xl text-gray-700 font-medium mb-8">
                Your privacy is important to us. This policy explains how
                LetterLove collects, uses, and protects your information.
              </p>

              <h3 className="text-2xl font-serif font-bold text-gray-800 mt-8 mb-4">
                1. Information We Collect
              </h3>
              <p>When you use LetterLove, we may collect:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Generated Content:</strong> The letters and messages
                  you create using our AI.
                </li>
                <li>
                  <strong>Photos:</strong> Some letters let you add photos.
                  We make a smaller copy without the location and other hidden
                  details your camera saved, and store that copy with ImageKit,
                  our image host. We never store the original. Anyone who has
                  the letter&apos;s link can see its photos. When you delete
                  the letter or take a photo out of it, we delete the photo.
                </li>
                <li>
                  <strong>Usage Data:</strong> We use Umami, an analytics service
                  without cookies, to count things like which templates are
                  popular. The address of a letter, the names in it, its title
                  and its words are removed before anything is sent to Umami.
                </li>
                <li>
                  <strong>Mirror Letter Photos:</strong> If someone opening a
                  Mirror Letter lets it use the camera, it takes three photos
                  while they read. The photos stay in their browser. They are
                  never uploaded to us, and they are gone when the page is closed,
                  unless that person saves or shares them.
                </li>
                <li>
                  <strong>Authentication Data:</strong> If you sign in, we
                  simply store your basic profile info to save your history.
                </li>
                <li>
                  <strong>Letter Opens and Reactions:</strong> When someone
                  opens a card you sent, we record that it was opened, and any
                  emoji reaction they tap, so we can show you a read receipt.
                  We do not store the reader&apos;s IP address, name, or email
                  &mdash; only a one-way scrambled code that is different for
                  every card, so opens of two different cards can never be
                  linked back to the same person. Deleting a card deletes its
                  opens and reactions with it.
                </li>
                <li>
                  <strong>Notifications:</strong> If you tap &ldquo;Tell me when
                  it&apos;s opened&rdquo;, your browser gives us an address that
                  reaches it. We keep that address with your letter, next to a
                  scrambled code for your own browser, so that looking at your own
                  letter doesn&apos;t notify you. We use them only to tell you when
                  the letter is opened, reacted to or answered. The notification
                  travels encrypted through your browser&apos;s own service (Google,
                  Mozilla, Apple or Microsoft). It can show the name you wrote the
                  letter to, but never any words from the letter. To turn it off,
                  tap the same button again before you leave that page, or block
                  notifications from LetterLove in your browser&apos;s settings,
                  which stops them for every letter. Deleting the letter deletes
                  the address with it.
                </li>
              </ul>

              <h3 className="text-2xl font-serif font-bold text-gray-800 mt-8 mb-4">
                2. How We Use Your Data
              </h3>
              <p>We use your data to:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Provide and improve the LetterLove service.</li>
                <li>Generate the content you request.</li>
                <li>Ensure the security of our platform.</li>
              </ul>
              <p className="mt-4">
                We do <strong>not</strong> sell your personal data to third
                parties.
              </p>

              <h3 className="text-2xl font-serif font-bold text-gray-800 mt-8 mb-4">
                3. AI Processing
              </h3>
              <p>
                To generate your letters, text inputs are processed by our AI
                provider. Data shared for generation is subject to
                their privacy policies but is not used to train their models by
                default.
              </p>

              <h3 className="text-2xl font-serif font-bold text-gray-800 mt-8 mb-4">
                4. Cookies
              </h3>
              <p>
                We use cookies to remember your preferences and keep you logged
                in. When you open a card, answer one or turn on notifications
                for one, we also set one cookie holding a random code, so that
                opening the same card twice is not counted as two different
                readers and your own visits don&apos;t notify you. It contains
                nothing about you and is
                not readable by any script on the page. You can control cookie
                settings in your browser.
              </p>

              <h3 className="text-2xl font-serif font-bold text-gray-800 mt-8 mb-4">
                5. Contact Us
              </h3>
              <p>
                If you have any questions about this Privacy Policy, please
                contact us.
              </p>
              <div className="mt-6">
                <Link
                  href="/contact"
                  className="btn-primary px-6 py-3 rounded-full font-bold text-sm inline-block no-underline hover:text-white shadow-lg shadow-pink-200/50"
                >
                  Contact Support
                </Link>
              </div>

              <div className="mt-12 pt-8 border-t border-gray-100 text-center text-sm text-gray-500">
                Last Updated: December 24, 2026
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
