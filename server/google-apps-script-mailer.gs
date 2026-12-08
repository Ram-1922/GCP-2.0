// Deploy this as a Web App at https://script.google.com under srirammurugan1906@gmail.com
// (Execute as: Me | Who has access: Anyone)
// Then add EMAIL_WEBHOOK_URL and EMAIL_WEBHOOK_SECRET to Render Environment Variables.

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('EMAIL_WEBHOOK_SECRET');
    if (expectedSecret && payload.secret !== expectedSecret) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    GmailApp.sendEmail(payload.to, payload.subject, payload.text, {
      name: 'GCP-2.0',
      htmlBody: payload.html,
    });

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
