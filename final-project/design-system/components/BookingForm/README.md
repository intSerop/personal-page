# BookingForm

The appointment request, phone-first: four required fields, two optional, a WhatsApp-green submit, and the clinic's other channels underneath.

**Markup:** `<form class="mm-booking">` › `div.mm-booking__head` (`p.mm-notice.mm-notice--live`, `h2.title-3`, `p.mm-booking__sub`) › SegmentedControl (`who`) › `div.mm-row` (`firstName`, `lastName`) › `div.mm-row` (`dob`, `phone`) › SelectField (`doctor`) › textarea (`reason`) › `button.mm-btn.mm-btn--whatsapp.mm-btn--lg.mm-btn--block` › `p.mm-booking__note` › `div.mm-booking__or` › SocialLinks (call, Instagram).

- Required, and only these: first name, last name, date of birth, phone.
- Green because it sends to WhatsApp; the black "Book an appointment" buttons elsewhere lead here.
- After a valid submit, replace the form with MessagePreview. Script and message format: Booking flow section.
