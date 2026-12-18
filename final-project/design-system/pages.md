# Pages and sections

The site map from the client brief, with the components each page is built from. Navigation shows five pages; the rest are reached from the home page, the footer and inside pages.

## Navigation

`NavBar`: Services, Doctors, International patients, For organisations, About, plus `LanguageSwitch` and the Book button. `Footer` repeats everything, adds Mobile clinics, Medical education and Contact.

## Home (phone order)

1. `Hero`: "Family medicine with international doctors" with the emblem-M and staff faces, the black Book button, the red-orange stage with doctor cards and the `Seal`.
2. Services: `SectionHeader` + three to six full-photo `ServiceCard`s + "All services" leading to `ServiceList`.
3. How we work: four `ValueItem` statements on `surface-alt`.
4. Doctors: three `DoctorCard`s + "Meet the whole team".
5. `PromoBanner` coupon when there is a current offer (for example 30% off lab tests).
6. Mobile clinics: one real photo and two sentences about the charitable work.
7. Instagram: the latest six posts in a 3 by 2 grid, linking to Instagram.
8. `FAQ`: five questions.
9. Booking: `BookingForm` (with `SocialLinks` under it) beside `ContactCard` on desktop, stacked on phones.
10. `Footer`. `MobileBookBar` floats over everything on phones.

## Services

`ServiceList` rows, grouped: consultations (pediatrics, family medicine, gynecology, pulmonology, pediatric oncology and hematology), check-ups and prevention (growth and development, women's and men's check-ups), diagnostics (ultrasound, EKG, vision testing, audiometry), laboratory (Express Plus, 30% discount), pregnancy (doula, birth preparation courses), documents (travel, insurance, school, employment). Prices, where shown, in each row's price slot. One Book button per service page.

## Doctors (team)

All staff as `DoctorCard`s, doctors first, then nurses, therapists, doula and reception. No separate profile pages.

## International patients

For expats, tourists and travellers: languages spoken (Kyrgyz, Russian, English, Chinese, German, French), short-term care, medical documents and insurance letters, how to find the clinic. `FAQ` for visitors. Embassies and partner organisations will link here.

## For organisations

For schools, companies, embassies and universities: yearly staff check-ups, student offers, how a partnership works, a contact button (WhatsApp or email) instead of the patient booking form.

## Mobile clinics

The charitable heart of MercyMed: ten years of outreach in the regions, how a trip works, photos from trips, how a village can invite the team.

## Medical education

Training for doctors, residents and medical students: what the clinic offers, who to contact. Information only, no application form needed.

## About

History (outreach work for over 10 years, the clinic in Bishkek since October 2023), mission and values, evidence-based medicine explained, the leadership.

## Contact

`ContactCard`, an embedded map (2GIS or Google), `BookingForm`.

## Keeping it current

Prices, staff, promos and photos must be easy for three people to edit: Dr. Lukas, the receptionist and the videographer. Store them as data (a CMS or simple JSON files), not text buried in HTML, and remove expired promos right away.
