// SMS notifications via Twilio — silently skipped if env vars not set
const SID   = process.env.TWILIO_ACCOUNT_SID;
const TOKEN = process.env.TWILIO_AUTH_TOKEN;
const FROM  = process.env.TWILIO_PHONE;

async function sendSMS(to, body) {
  if (!SID || !TOKEN || !FROM) return;
  if (!to || !to.startsWith('+')) return;
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${SID}:${TOKEN}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: FROM, Body: body }).toString(),
    });
    const data = await res.json();
    if (!res.ok) console.error('Twilio error:', data.message);
    else console.log(`SMS sent to ${to}`);
  } catch (e) { console.error('SMS failed (non-fatal):', e.message); }
}

// Appointment confirmation
async function notifyAppointmentConfirmed(appt) {
  if (!appt.citizen_phone) return;
  await sendSMS(appt.citizen_phone, [
    `✅ QueueJM Appointment Confirmed`,
    `Agency: ${appt.agency_name}`,
    `Service: ${appt.service_name}`,
    `Date: ${appt.date} at ${appt.time_slot}`,
    `Queue #: ${appt.queue_number}`,
    `Track: https://queuejm.com/track/${appt.id}`,
  ].join('\n'));
}

// Reminder (sent 1 hour before)
async function notifyReminder(appt) {
  if (!appt.citizen_phone) return;
  await sendSMS(appt.citizen_phone, [
    `⏰ QueueJM Reminder — 1 hour to go!`,
    `${appt.agency_name} — ${appt.service_name}`,
    `Today at ${appt.time_slot}`,
    `Queue #: ${appt.queue_number}`,
    `Track: https://queuejm.com/track/${appt.id}`,
  ].join('\n'));
}

// "You're next" — sent when ~3 people ahead
async function notifyAlmostYourTurn(entry, ahead) {
  if (!entry.citizen_phone) return;
  await sendSMS(entry.citizen_phone, [
    `🔔 QueueJM — Almost Your Turn!`,
    `${ahead} people ahead of you at ${entry.agency_name}`,
    `Your queue number: ${entry.queue_number}`,
    `Service: ${entry.service_name}`,
    `Please make your way to the office now.`,
  ].join('\n'));
}

// "It's your turn" — agent calls the number
async function notifyYourTurn(entry, window_number) {
  if (!entry.citizen_phone) return;
  await sendSMS(entry.citizen_phone, [
    `🟢 QueueJM — IT'S YOUR TURN!`,
    `Queue #${entry.queue_number} — Please proceed to ${window_number ? 'Window ' + window_number : 'the service desk'}.`,
    `${entry.agency_name} — ${entry.service_name}`,
    `If you miss your turn, you may need to re-join the queue.`,
  ].join('\n'));
}

// Rating request after service
async function notifyRatingRequest(entry) {
  if (!entry.citizen_phone) return;
  await sendSMS(entry.citizen_phone, [
    `⭐ How was your experience at ${entry.agency_name}?`,
    `Rate your service (1-5 stars) at:`,
    `https://queuejm.com/rate/${entry.id}`,
    `Your feedback helps improve government services in Jamaica.`,
  ].join('\n'));
}

module.exports = { sendSMS, notifyAppointmentConfirmed, notifyReminder, notifyAlmostYourTurn, notifyYourTurn, notifyRatingRequest };
