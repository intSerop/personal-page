# Booking flow

Booking is the site's main goal. Today patients book by calling or writing on WhatsApp, and a few come through O-Doctor; reception keeps the real schedule in OpenEMR. The website joins this flow instead of creating a second calendar.

## Phase 1 (build this): form to WhatsApp

1. The visitor taps **Book an appointment** (nav, hero, mobile book bar, a service page or a doctor card).
2. `BookingForm` opens on its own page (`/book`) or as a section. If they came from a doctor card, that doctor is preselected.
3. They fill four required fields: **first name, last name, date of birth, phone**. Optional: who it is for (adult, child, pregnancy), doctor, reason and preferred day.
4. The green **Send request on WhatsApp** button checks the fields, then opens WhatsApp with a ready message to reception. The visitor presses send. (Green because it goes to WhatsApp; every black "Book an appointment" button on the site leads to this form.)
5. Reception replies on WhatsApp with available times and enters the booking in OpenEMR, exactly as today.

Why: no double bookings between OpenEMR, O-Doctor and the site; nothing for reception to keep in sync; works on every phone in Bishkek. The clinic said exact time-slot booking is not needed at the start.

### The message

Keep it readable for reception, in the language of the page:

```
New appointment request (website)
For: Child
Name: Aigerim Sadykova
Date of birth: 12.04.2019
Phone: +996 555 123 456
Doctor: Any available doctor
Reason: cough for a week, Thursday morning if possible
```

### The script

```js
const CLINIC_WHATSAPP = '996XXXXXXXXX'; // clinic number, digits only — get it from the clinic
document.querySelector('.mm-booking').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  // mark empty required fields: add .is-invalid to their .mm-field and stop
  const lines = [
    'New appointment request (website)',
    'For: ' + f.who.value,
    'Name: ' + f.firstName.value + ' ' + f.lastName.value,
    'Date of birth: ' + f.dob.value.split('-').reverse().join('.'),
    'Phone: +996 ' + f.phone.value,
    'Doctor: ' + f.doctor.value,
    f.reason.value ? 'Reason: ' + f.reason.value : ''
  ].filter(Boolean);
  window.open('https://wa.me/' + CLINIC_WHATSAPP + '?text=' + encodeURIComponent(lines.join('\n')), '_blank');
  // then replace the form with the MessagePreview: the same lines in a WhatsApp bubble, plus "Press send to finish"
});
```

## Rules

- Never ask for more than the four required fields. Address is not needed.
- Never promise a time on the website. Say "Reception confirms your time on WhatsApp".
- Medical services (ultrasound, EKG, lab, vision and hearing tests) are booked through a consultation first: their pages lead to the same form, with the service in the reason.
- Under the form, offer the other channels with `SocialLinks`: call reception and Instagram. Not a second WhatsApp button: the submit already is one.
- Do not collect medical history or show medical records on the website: the clinic does not want sensitive data there.
- Translate the form, the message and the errors into all three languages.

## Phase 2 (later, optional)

- **Doctor list from one source.** Keep doctors in one data file or CMS collection used by the team page and the doctor select, so a staff change updates both.
- **Real-time slots** only through OpenEMR's own appointment API, hosted with OpenEMR on the clinic's server in Germany. Treat it as a separate project: it needs the clinic's tech support and careful security review.
