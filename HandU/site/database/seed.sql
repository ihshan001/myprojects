-- Nur Al-Haram — seed data
-- Everything that is currently hardcoded in src/catalog.js and src/content.js.
-- After this runs, no package, price, word or photo name lives in code.
--
-- Dates: Umrah departures are generated for the next few months; Hajj
-- departures hang off the lunar seasons. Both are ordinary rows the office can
-- edit in the admin, which is the point.

SET NAMES utf8mb4;

-- ---------------------------------------------------------------- settings

INSERT INTO settings (`group`, `key`, value, label, input_type, sort_order) VALUES
('company', 'company_name',      'Nur Al-Haram',                'Business name', 'text', 1),
('company', 'company_tagline',   'Hajj & Umrah',                'Tagline under the name', 'text', 2),
('company', 'phone',             '+94 77 123 4567',             'Phone number', 'tel', 3),
('company', 'phone_e164',        '+94771234567',                'Phone for tel: links', 'tel', 4),
('company', 'whatsapp',          '94771234567',                 'WhatsApp number (digits only)', 'tel', 5),
('company', 'email',             'info@nuralharam.com',         'Email address', 'email', 6),
('company', 'office',            'Colombo, Sri Lanka',          'Office location (short)', 'text', 7),
('company', 'address',           '128 Galle Road, Colombo 03',  'Street address', 'text', 8),
('company', 'makkah_office',     'Jeddah, Saudi Arabia',        'Destination office', 'text', 9),
('company', 'hours',             'Sat–Thu · 9am – 6pm',        'Office hours', 'text', 10),
('company', 'reply_time',        'Usually replies within minutes','Reply expectation', 'text', 11),
('company', 'licence',           'SLTDA TA 2841',               'Licence number', 'text', 12),
('company', 'since',             '2011',                        'Operating since (year)', 'number', 13),
('company', 'contact_lead',     'Speak to a real person about your journey. We answer messages in English, Sinhala and Tamil.', 'Line above the WhatsApp button', 'textarea', 15),
('company', 'map_url',          'https://maps.google.com/?q=Galle+Road+Colombo+03+Sri+Lanka', 'Google Maps link for the office', 'url', 16),
('company', 'gateways',          'Colombo, Kandy, Jaffna',      'Departure cities (comma separated)', 'text', 14),
('company', 'footer_copy',       'Trusted Hajj & Umrah services for a spiritual journey of a lifetime.', 'Footer sentence', 'textarea', 15),
('company', 'motto',             'A journey closer to Allah',   'Motto in the footer', 'text', 16),

('pricing', 'rate_lkr',          '92',                          'SAR → LKR exchange rate', 'number', 20),
('pricing', 'currency_label',    'LKR',                         'Display currency', 'text', 21),
('pricing', 'lead_days',         '5',                           'Booking lead time (days)', 'number', 22),

('booking', 'hold_hours',        '24',                          'Hours an unconfirmed request holds seats', 'number', 30),
('booking', 'max_party',         '100',                         'Maximum travellers per request', 'number', 31),
('booking', 'terms_url',         '/terms',                      'Terms link', 'text', 32),

-- How a new booking reaches the person who handles bookings. The site always
-- stores the booking first; these decide who gets told, and how.
('alerts', 'notify_email',      'info@nuralharam.com',        'Email that new bookings go to', 'email', 50),
('alerts', 'notify_sms_to',     '',                           'Mobile number for text alerts', 'tel', 51),
('alerts', 'notify_whatsapp_to','',                           'WhatsApp number for alerts', 'tel', 52),
('alerts', 'sms_gateway',       'none',                       'SMS provider (dialog, twilio or none)', 'text', 53),
('alerts', 'sms_api_key',       '',                           'SMS provider key', 'text', 54),
('alerts', 'sms_sender',        'NurAlHaram',                 'Name shown as the SMS sender', 'text', 55),
('alerts', 'cron_key',          'change-this-key',            'Key for the alert retry link', 'text', 56),

('whatsapp', 'opening_message',  'Assalamu alaikum. I would like to ask about your Umrah and Hajj packages.', 'Opening WhatsApp message', 'textarea', 40),
('whatsapp', 'question_stage',   'Where are you in your planning?', 'WhatsApp question 1 label', 'text', 41),
('whatsapp', 'question_stage_1', 'Just exploring options',      'Answer 1', 'text', 42),
('whatsapp', 'question_stage_2', 'Ready to book soon',          'Answer 2', 'text', 43),
('whatsapp', 'question_stage_3', 'Already booked, need help',   'Answer 3', 'text', 44),
('whatsapp', 'question_group',   'Who is travelling?',          'WhatsApp question 2 label', 'text', 45),
('whatsapp', 'question_group_1', 'Just me',                     'Answer 1', 'text', 46),
('whatsapp', 'question_group_2', 'Couple',                      'Answer 2', 'text', 47),
('whatsapp', 'question_group_3', 'Family or group',             'Answer 3', 'text', 48),

('gallery', 'gallery_note', 'Images illustrate our destinations and the group travel experience.', 'Line under the gallery grid', 'text', 120),
('home', 'next_departure_label','Next departure',              'Wording above the next departure on the home page', 'text', 57),
('home', 'hero_photo',           'makkah-hero',                 'The big photograph at the top of the home page', 'photo', 58),
('home', 'screen_title',         'Hajj & Umrah journeys',       'Page title for screen readers (announces the site)', 'text', 59),
('home', 'hero_title_1',         'A Journey',                   'Hero headline, line 1', 'text', 60),
('home', 'hero_title_2',         'Closer to Allah',             'Hero headline, line 2', 'text', 61),
('home', 'packages_lede',        'Choose from our carefully designed packages for a blessed journey.', 'What the first line of the packages page says', 'textarea', 59),
('home', 'hero_sub_1',           'Trusted Umrah & Hajj packages','Hero sub-headline, line 1', 'text', 62),
('home', 'hero_sub_2',           'for a peaceful and meaningful','Hero sub-headline, line 2', 'text', 63),
('home', 'hero_sub_3',           'experience.',                 'Hero sub-headline, line 3', 'text', 64),
('home', 'hero_count',           '10000',                       'Pilgrims counted in the hero', 'number', 65),
('home', 'hero_count_label',     'pilgrims from Sri Lanka since','Hero counter sentence', 'text', 66),
-- The about page's prose and its three headline numbers. They were written into
-- the template; anything a visitor reads belongs here instead.
('about', 'about_lede',          'we help you plan a meaningful Hajj or Umrah journey. Our team in Jeddah brings your flights, hotel stays, transfers and guided visits together in one itinerary.', 'About page, opening paragraph', 'textarea', 110),
('about', 'about_body_1',        'From your first question about visas to your last ride to the airport, you will have a person to turn to.', 'About page, second paragraph', 'textarea', 111),
('about', 'about_body_2',        'Whether you are visiting the holy cities for the first time or returning with family, we want you to have time for what brought you here.', 'About page, third paragraph', 'textarea', 112),
('about', 'stat_groups',         '142',   'Groups guided (about page)',   'text', 113),
('about', 'stat_groups_label',   'Groups guided',  'Label under the groups figure', 'text', 114),
('about', 'stat_pilgrims',       '9,800', 'Pilgrims served (about page)', 'text', 115),
('about', 'stat_pilgrims_label', 'Pilgrims served', 'Label under the pilgrims figure', 'text', 116),
('about', 'stat_rating',         '4.9',   'Guest rating (about page)',    'text', 117),
('about', 'stat_rating_label',   'Guest rating', 'Label under the rating', 'text', 118),
('about', 'about_photo',         'makkah-day', 'Photo at the top of the about page (a media short name)', 'text', 119),
('about', 'about_photo_alt',     'The Makkah Clock Tower and the Grand Mosque', 'Alt text for that photo', 'text', 120),
('home', 'group_strip_title',    'Everyone travels as a group', 'Group strip heading', 'text', 70),
('home', 'group_strip_body',     'One coach, shared hotels and a guide for the whole party — that is what keeps the price down and the rites simple.', 'Group strip sentence', 'textarea', 71),
('home', 'featured_title',       'Popular Umrah Packages',      'Featured section heading', 'text', 75),
('home', 'featured_intro',       'Carefully designed for your comfort, convenience and peace of mind.', 'Featured section intro', 'textarea', 76),
('home', 'group_cta_title',      'Travelling with family or a group?', 'Group CTA heading', 'text', 77),
('home', 'group_cta_body',       'Get special rates and a dedicated travel expert.', 'Group CTA sentence', 'text', 78),
('home', 'why_title',            'Your Journey, Our Responsibility', 'Why-us heading', 'text', 80),
('home', 'experience_title',     'More Than a Trip',            'Experience heading, line 1', 'text', 82),
('home', 'experience_title_2',   'A Spiritual Experience',      'Experience heading, line 2', 'text', 83),
('home', 'experience_body',      'We take care of every detail, so you can focus on what truly matters.', 'Experience sentence', 'textarea', 84),
('home', 'experience_cta',       'Watch Our Video',             'Experience button label', 'text', 85),
('home', 'gallery_title',        'Moments in the Holy Cities',  'Gallery section heading', 'text', 86),
('home', 'gallery_intro',        'Photographs from recent groups in Makkah and Madinah.', 'Gallery section intro', 'textarea', 87),
('home', 'finale_title',         'Let’s Make Your',             'Closing section heading, line 1', 'text', 90),
('home', 'finale_title_2',       'Umrah a Reality',             'Closing section heading, line 2', 'text', 91),
('home', 'finale_body',          'Speak with our travel experts and find the perfect package for you.', 'Closing sentence', 'textarea', 92),
('home', 'dock_label',           'Next departure from',         'Sticky bar label', 'text', 93),

('splash', 'splash_photo',        'splash-night',                'The photograph behind the opening screen', 'photo', 94),
('splash', 'title_1',            'Your Journey.',               'Splash headline, line 1', 'text', 95),
('splash', 'title_2',            'Our Responsibility.',         'Splash headline, line 2', 'text', 96),
('splash', 'sub_1',              'Trusted Hajj & Umrah services','Splash sub-headline, line 1', 'text', 97),
('splash', 'sub_2',              'for a spiritual journey of a lifetime.', 'Splash sub-headline, line 2', 'text', 98),

('nav', 'cta_label',             'Book Your Journey',           'Header button label', 'text', 110),

('seo', 'default_title',         'Nur Al-Haram — Hajj & Umrah from Sri Lanka', 'Default page title', 'text', 120),
('seo', 'default_description',   'Trusted Hajj and Umrah packages departing from Colombo, Kandy and Jaffna. Group journeys, licensed guides and transparent pricing.', 'Default meta description', 'textarea', 121);

-- ------------------------------------------------------------- pages table
-- Copy for the standalone pages; the intro line sits under the heading.

INSERT INTO pages (slug, title, intro, meta_title, meta_description, is_published, updated_at) VALUES
('about', 'About Nur Al-Haram', 'A Jeddah-based team helping pilgrims reach the two holy cities with care.', 'About Nur Al-Haram', 'A team helping pilgrims from Sri Lanka reach Makkah and Madinah with care.', 1, NOW()),
('why-us', 'Why Choose Us', 'The care behind every journey we plan.', 'Why Choose Nur Al-Haram', 'Licensed guides, transparent pricing and group departures every month.', 1, NOW()),
('gallery', 'Gallery', 'Makkah, Madinah and the people who travel with us.', 'Gallery', 'Photographs from our groups in Makkah and Madinah.', 1, NOW()),
('faqs', 'Frequently Asked Questions', 'Everything you need before you request a journey.', 'Hajj & Umrah FAQs', 'Answers about visas, payments, family travel and cancellation.', 1, NOW()),
('contact', 'Contact Us', 'We are here to help you plan, book and prepare.', 'Contact Nur Al-Haram', 'Call, email or message our Colombo office.', 1, NOW()),
('customize', 'Customize Your Trip', 'Tell us your dates, group and preferences and we will design the journey around you.', 'Customize Your Trip', 'Request a tailored Hajj or Umrah itinerary.', 1, NOW()),
('home', 'Home', '', 'Hajj & Umrah from Sri Lanka', 'Group departures to Makkah and Madinah.', 1, NOW()),
('packages', 'Packages', 'Group departures to Makkah and Madinah.', 'Umrah & Hajj Packages', 'Compare group departures, prices and inclusions.', 1, NOW()),
('departures', 'Group Departures', 'Every journey leaves as a group.', 'Group Departures', 'Upcoming group departures with places remaining.', 1, NOW());

-- ---------------------------------------------------------------- packages
-- ids are fixed so package_dates below can reference them.

-- What the agency sells. Two to start; the office adds its own from the admin.
INSERT INTO journey_types (name, blurb, is_published, sort_order) VALUES
('Umrah', 'A shorter journey to Makkah and Madinah, any time of year.', 1, 1),
('Hajj',  'The pilgrimage in the days of Dhul Hijjah, with a group leader.', 1, 2);

INSERT INTO packages (id, slug, trip_type, name, cover_image, price_sar, days, stars, description, route, group_size, is_published, is_featured, featured_label, sort_order, created_at, updated_at) VALUES
(1, 'classic-umrah', 'Umrah', 'Classic Umrah', 'kaaba-detail', 4999, 12, 3,
 'A balanced stay in the two holy cities. Perform Umrah with a guide in Makkah, then spend unhurried days near the Prophet’s Mosque in Madinah.',
 'Jeddah · Makkah · Madinah', 42, 1, 1, 'Most Popular', 1, NOW(), NOW()),
(2, 'madinah-first', 'Umrah', 'Madinah First Umrah', 'madinah', 5499, 10, 4,
 'Settle into the peaceful rhythm of Madinah before traveling to Makkah. Your guide will help you prepare for Ihram and your first visit to the Kaaba.',
 'Madinah · Makkah · Jeddah', 36, 1, 1, 'Family Friendly', 2, NOW(), NOW()),
(3, 'essential-hajj', 'Hajj', 'Essential Hajj', 'hajj', 19999, 18, 3,
 'Prepare for the days of Hajj in Makkah with an experienced group leader. Travel together to Mina, Arafat and Muzdalifah, then visit Madinah after Hajj.',
 'Jeddah · Makkah · Madinah', 50, 1, 0, '', 3, NOW(), NOW()),
(4, 'family-umrah', 'Umrah', 'Family Umrah', 'courtyard', 6499, 13, 4,
 'A relaxed itinerary for families traveling across generations, with time to rest between visits, family room options and guided outings in both holy cities.',
 'Jeddah · Makkah · Madinah', 30, 1, 0, '', 4, NOW(), NOW()),
(5, 'signature-umrah', 'Umrah', 'Signature Umrah', 'clock-tower', 7999, 9, 5,
 'Enjoy a shorter stay with five-star hotels close to the mosques. Small groups and dedicated transfers leave you more time for prayer and reflection.',
 'Jeddah · Makkah · Madinah', 18, 1, 1, 'Small Group', 5, NOW(), NOW()),
(6, 'comfort-hajj', 'Hajj', 'Comfort Hajj', 'mina', 23999, 16, 4,
 'A guided Hajj with four-star stays in Makkah and Madinah, group transport between the holy sites and a dedicated coordinator during the rites.',
 'Jeddah · Makkah · Madinah', 46, 1, 0, '', 6, NOW(), NOW()),
(7, 'signature-hajj', 'Hajj', 'Signature Hajj', 'makkah-hero', 29999, 20, 5,
 'Allow extra time for worship and rest before and after Hajj. Travel in a smaller group with five-star accommodation outside the days at the holy sites.',
 'Jeddah · Makkah · Madinah', 24, 1, 0, '', 7, NOW(), NOW());

-- ------------------------------------------------------- departure dates
-- Umrah: monthly departures on fixed days. Hajj: tied to the seasonal windows.
-- Written with plain intervals so the same statements parse on both MySQL and
-- SQLite (see SqlDialect.php). From now on the office adds dates in the admin.


-- ------------------------------------------------------------- inclusions

INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(1,'Plane','Flight',1),(1,'BusFront','Transport',2),(1,'Hotel','Hotel',3),(1,'FileCheck2','Visa',4);
INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(2,'Plane','Flight',1),(2,'BusFront','Transport',2),(2,'Hotel','Hotel',3),(2,'FileCheck2','Visa',4);
INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(3,'Plane','Flight',1),(3,'BusFront','Mina bus',2),(3,'Hotel','Hotel',3),(3,'FileCheck2','Visa',4);
INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(4,'Plane','Flight',1),(4,'BusFront','Transport',2),(4,'Hotel','Hotel',3),(4,'FileCheck2','Visa',4);
INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(5,'Plane','Flight',1),(5,'BusFront','Transport',2),(5,'Hotel','Hotel',3),(5,'FileCheck2','Visa',4);
INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(6,'Plane','Flight',1),(6,'BusFront','Mina bus',2),(6,'Hotel','Hotel',3),(6,'FileCheck2','Visa',4);
INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES
(7,'Plane','Flight',1),(7,'BusFront','Transport',2),(7,'Hotel','Hotel',3),(7,'FileCheck2','Visa',4);

-- ----------------------------------------------------------------- hotels

INSERT INTO package_hotels (package_id, city, name, stars, distance_note, sort_order) VALUES
(1,'Makkah','Al Massa Grand',3,'850 m from the Haram',1),
(1,'Madinah','Al Eiman Taibah',3,'400 m from the Mosque',2),
(2,'Madinah','Al Eiman Taibah',4,'300 m from the Mosque',1),
(2,'Makkah','Elaf Al Mashaer',4,'1.2 km from the Haram',2),
(3,'Makkah','Makkah Tower',3,'1.4 km from the Haram',1),
(3,'Madinah','Dar Al Taqwa',3,'600 m from the Mosque',2),
(4,'Makkah','Al Massa Grand',4,'850 m from the Haram',1),
(4,'Madinah','Frontel Al Harithia',4,'350 m from the Mosque',2),
(5,'Makkah','Swissôtel Al Maqam',5,'Inside Abraj Al Bait',1),
(5,'Madinah','Dar Al Iman InterContinental',5,'200 m from the Mosque',2),
(6,'Makkah','Elaf Kinda',4,'700 m from the Haram',1),
(6,'Madinah','Al Eiman Royal',4,'250 m from the Mosque',2),
(7,'Makkah','Fairmont Clock Royal Tower',5,'At the Haram',1),
(7,'Madinah','The Oberoi Madinah',5,'150 m from the Mosque',2);

-- ------------------------------------------------------------ booking options

INSERT INTO tiers (name, extra_sar, description, sort_order) VALUES
('Standard', 0, 'Shared transfers & rooms', 1),
('Deluxe', 1000, 'Upgraded rooms & breakfast', 2),
('Premium', 2000, 'Five-star rooms & private transfers', 3);

INSERT INTO room_types (label, sort_order) VALUES
('Double room (2 people)', 1),('Triple room (3 people)', 2),('Quad room (4 people)', 3),('Single room', 4);

INSERT INTO payment_options (label, sort_order) VALUES
('Pay later', 1),('Request a secure payment link', 2);

INSERT INTO age_groups (id, label, ages, price_factor, sort_order) VALUES
('adults','Adults','12+ years',1.00,1),
('children','Children','2–11 years',0.75,2),
('infants','Infants','Under 2 years',0.10,3);

-- ----------------------------------------------------------------- content

INSERT INTO benefits (icon, title, body, sort_order) VALUES
('BadgeCheck','Experienced Team','Guides who know the holy sites and the rites of Hajj and Umrah.',1),
('BadgeDollarSign','Transparent Pricing','See prices per traveler and what your package includes.',2),
('Compass','Guided Visits','Explore the history of Makkah and Madinah with a local guide.',3),
('Headset','Complete Support','One team for your documents, transfers and accommodation.',4),
('HandHeart','Spiritual Focus','An itinerary with time for prayer, reflection and rest.',5);

INSERT INTO credentials (icon, title, detail, sort_order) VALUES
('ShieldCheck','SLTDA licensed','Registration TA 2841',1),
('MapPin','Colombo office','Walk in, or call us',2),
('Users','Since 2011','Departures every month',3),
('BadgeCheck','Saudi partners','Licensed Makkah guides',4);

INSERT INTO reasons (icon, label, sort_order) VALUES
('Diamond','Trusted & Experienced',1),
('ShieldCheck','Transparent Pricing',2),
('Users','Dedicated Support',3),
('Heart','Thousands of Happy Pilgrims',4);

INSERT INTO how_steps (icon, title, body, sort_order) VALUES
('Search','Search','Choose your dates and package',1),
('ClipboardList','Book','Confirm and pay securely',2),
('Briefcase','Prepare','Get guidance and support',3),
('Plane','Travel','Begin your blessed journey',4);

INSERT INTO reviews (author, location, quote, stars, is_published, sort_order) VALUES
('Aisha K.','Colombo','Everything was well organized from start to finish. The team was very supportive and made our Umrah journey truly memorable.',5,1,1),
('Mohammed R.','Saudi Arabia','Excellent service and great value. The hotels, transport and support were beyond our expectations. Highly recommended!',5,1,2),
('Yusuf M.','Malaysia','A truly spiritual and hassle-free experience. May Allah reward the entire team for their dedication.',5,1,3),
('Fatima S.','Colombo','A calm, well-paced itinerary with time for worship. Our guide answered every question with patience and care.',5,1,4);

INSERT INTO faqs (question, answer, show_on_home, is_published, sort_order) VALUES
('What is included in a package?','Our packages include flights from the agreed departure airport, hotel stays in Makkah and Madinah, local transport, visa assistance and a guide. Open the Inclusions tab on a package for details. Your final quote lists the airport, hotel names and meals.',1,1,1),
('Do I need a visa?','Most international pilgrims need a valid visa and the appropriate permits. Our team will explain the requirements for your nationality and itinerary. Hajj requires specific authorization; an Umrah or tourist visa does not permit Hajj.',1,1,2),
('How do I book?','Choose a package, select an available date, then set your traveler count and service level. You can send the details to our team on WhatsApp or complete a booking request on this website. A request is not a confirmed reservation.',1,1,3),
('Can I travel with my family?','Yes. Select the number of adults, children aged 2–11 and infants under 2. Tell us about any connecting rooms, extra beds or mobility support you need. Family bookings are subject to current visa and age requirements.',1,1,4),
('How does payment work?','No payment is collected on this website. Once we verify availability and agree on the price with you, you can arrange payment with the team or request a secure payment link. Never send card information through our forms.',1,1,5),
('Can I customize my trip?','Yes. Use Customize Trip to share your preferred month, travel party, departure city and hotel category. We’ll use those details to prepare an itinerary and a tailored quote.',0,1,6),
('What is your cancellation policy?','You can withdraw a request at no cost before confirming. After confirmation, airline, visa and hotel fees may apply. We will share the cancellation deadlines and charges for your specific itinerary before you pay.',0,1,7),
('Can you arrange wheelchair assistance?','Tell us about assistance needs in Special requests, or contact our team before booking. We’ll check accessible room availability, airport assistance and transport options with our partners.',0,1,8);

INSERT INTO policy_sections (policy, title, body, sort_order) VALUES
('terms','Bookings','Submitting a form or sending a WhatsApp message is a request, not a reservation. All places are subject to availability, eligibility and written confirmation. Photographs are illustrative. We will send a final itinerary, hotel details and inclusions for approval before you commit.',1),
('terms','Prices & payments','Prices are estimates in Saudi riyals (SAR). The final amount depends on your departure airport, service level and room arrangements. A deposit may be required to secure your place. No payment is taken when you submit a request.',2),
('terms','Changes & cancellations','You may withdraw an unconfirmed request without charge. After confirmation, the terms in your written quote apply. Cancellation costs vary by airline, hotel and service provider. Contact us as early as possible if you need to change your plans.',3),
('terms','Travel documents','Travelers are responsible for valid passports, relevant visas, Hajj permits and health documentation. Assistance with an application does not guarantee approval by the authorities.',4),
('terms','Dates & itinerary','Hajj dates depend on the lunar calendar and official announcements. Routes and schedules may change due to local restrictions, safety requirements or events beyond our control. We will let you know about material changes as soon as possible.',5),
('terms','Questions','Please contact our travel team before confirming if any part of your itinerary, quote or cancellation terms is unclear.',6),
('privacy','Information we collect','We collect the name, phone number, email address, party size and trip preferences that you enter in our forms. Do not include payment information, medical records or passport numbers in a message.',1),
('privacy','How we use your information','We use your details to respond to your enquiry, check availability, prepare a quote and coordinate the services you request. We do not sell personal information.',2),
('privacy','Storage & security','Submitted requests are stored on our server outside the public website. We keep them for the time needed to manage your request and meet legal obligations.',3),
('privacy','Saved packages','When you use a heart icon, we save the package identifier on this device in your browser’s local storage. Remove favorites individually on the Saved Packages page or clear site data in your browser.',4),
('privacy','Sharing with third parties','We share only necessary details with travel providers when arranging the services you request. WhatsApp links take you to a separate service with its own privacy policy. The message is yours to review before sending.',5),
('privacy','Your rights','To request access, correction or deletion of your personal information, contact us with your request reference. We may need to verify your identity first.',6);

-- ------------------------------------------------------------------ media
-- The 24 existing photographs in public/images, as rows. New uploads are
-- appended by the admin rather than shipped with the code.

INSERT INTO media (slug, file_path, thumb_path, alt, category, caption, sort_order, created_at) VALUES
('makkah-hero','images/makkah-hero.webp','','The Kaaba and the minarets of Masjid al-Haram at sunset','Makkah','Sunset at the Kaaba',1,NOW()),
('splash-night','images/splash-night.webp','','Pilgrims at the Kaaba in Makkah at twilight','Makkah','Night at the Haram',2,NOW()),
('madinah-sunset','images/madinah-sunset.webp','','A lantern and minaret seen through an arch in Madinah','Madinah','Madinah at sunset',3,NOW()),
('umrah','images/umrah.webp','images/umrah-sm.webp','Morning at Masjid al-Haram','Makkah','Morning at Masjid al-Haram',4,NOW()),
('kaaba-detail','images/kaaba-detail.webp','images/kaaba-detail-sm.webp','In front of the Kaaba','Makkah','In front of the Kaaba',5,NOW()),
('madinah','images/madinah.webp','','The Green Dome','Madinah','The Green Dome',6,NOW()),
('journey','images/journey.webp','','Arriving at the Haram','Our Groups','Arriving at the Haram',7,NOW()),
('clock-tower','images/clock-tower.webp','images/clock-tower-sm.webp','Makkah at twilight','Makkah','Makkah at twilight',8,NOW()),
('courtyard','images/courtyard.webp','images/courtyard-sm.webp','The courtyard canopies','Madinah','The courtyard canopies',9,NOW()),
('hajj','images/hajj.webp','images/hajj-sm.webp','Tawaf at dusk','Makkah','Tawaf at dusk',10,NOW()),
('guide','images/guide.webp','images/guide-sm.webp','Meeting the guide','Our Groups','Meeting the guide',11,NOW()),
('mina','images/mina.webp','images/mina-sm.webp','The tents of Mina','Makkah','The tents of Mina',12,NOW()),
('hotel','images/hotel.webp','images/hotel-sm.webp','A hotel room in Makkah','Makkah','Where our groups stay',13,NOW()),
('makkah-day','images/makkah-day.webp','','The Makkah Clock Tower and the Grand Mosque','Makkah','The Clock Tower by day',14,NOW()),
('home-day','images/home-day.webp','','Pilgrims walking towards the Grand Mosque in daylight','Makkah','Walking to the Haram',15,NOW()),
('makkah-evening','images/makkah-evening.webp','','The Grand Mosque and its minarets in the evening','Makkah','Evening at the Haram',16,NOW());
-- ------------------------------------------------------- departure dates

INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(1, DATE_ADD(CURDATE(), INTERVAL 9 DAY), 24, 24, 0, 42, 1),
(1, DATE_ADD(CURDATE(), INTERVAL 18 DAY), 24, 24, 0, 42, 1),
(1, DATE_ADD(CURDATE(), INTERVAL 27 DAY), 24, 24, 0, 42, 1),
(1, DATE_ADD(CURDATE(), INTERVAL 36 DAY), 24, 24, 0, 42, 1),
(1, DATE_ADD(CURDATE(), INTERVAL 45 DAY), 24, 24, 0, 42, 1);
INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(2, DATE_ADD(CURDATE(), INTERVAL 12 DAY), 18, 18, 0, 36, 1),
(2, DATE_ADD(CURDATE(), INTERVAL 21 DAY), 18, 18, 0, 36, 1),
(2, DATE_ADD(CURDATE(), INTERVAL 30 DAY), 18, 18, 0, 36, 1);
INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(4, DATE_ADD(CURDATE(), INTERVAL 14 DAY), 14, 14, 0, 30, 1),
(4, DATE_ADD(CURDATE(), INTERVAL 24 DAY), 14, 14, 0, 30, 1),
(4, DATE_ADD(CURDATE(), INTERVAL 35 DAY), 14, 14, 0, 30, 1);
INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(5, DATE_ADD(CURDATE(), INTERVAL 16 DAY), 12, 12, 0, 18, 1),
(5, DATE_ADD(CURDATE(), INTERVAL 27 DAY), 12, 12, 0, 18, 1);
INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(3, DATE_ADD(CURDATE(), INTERVAL 120 DAY), 24, 24, 0, 50, 1),
(3, DATE_ADD(CURDATE(), INTERVAL 300 DAY), 24, 24, 0, 50, 1);
INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(6, DATE_ADD(CURDATE(), INTERVAL 130 DAY), 16, 16, 0, 46, 1),
(6, DATE_ADD(CURDATE(), INTERVAL 310 DAY), 16, 16, 0, 46, 1);
INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open) VALUES
(7, DATE_ADD(CURDATE(), INTERVAL 140 DAY), 8, 8, 0, 24, 1);

-- --------------------------------------------------------------- enquiries
-- Two worked examples so a new install is not an empty inbox: one request in
-- the state a website booking arrives in, and one message from the contact
-- form. They are sample data — "Before you go live" is where they are noticed.
INSERT INTO enquiries (reference, kind, status, name, phone, email, notes, package_id,
  package_date_id, party_json, tier, room, payment, total_sar, total_lkr, rate_used,
  admin_notes, source, created_at, locked_at, lock_reason) VALUES
('NAH-DEMO0001','booking','new','Amina Farook','+94 77 765 4321','amina@example.com',
 'Wheelchair, please, and a room near the lift.',1,1,'{"adults":2,"children":1,"infants":0}',
 'Standard','Double room (2 people)','Pay later',13747,1264724,92.00,
 'Rang on Tuesday, will confirm after payday.','website',NOW(),NOW(),'Submitted by the customer'),
('NAH-DEMO0002','contact','new','Rizwan Ali','+94 71 234 5678','rizwan@example.com',
 'Do you arrange Umrah for a family of six in April?',NULL,NULL,'','','','',NULL,NULL,NULL,
 '','website',NOW(),NOW(),'Submitted by the customer');
