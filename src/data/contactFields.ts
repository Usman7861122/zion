// Extra questions on the contact form. Add a new item here and it shows on /contact.
// Saul will send the list of questions from the old site. Put them below.
export type ContactField = {
  name: string;               // key sent to the server, e.g. 'reason'
  label: string;              // text shown above the field
  type: 'text' | 'textarea' | 'select' | 'radio' | 'checkbox';
  options?: string[];         // for select, radio, checkbox
  required?: boolean;
  half?: boolean;             // true = half width on large screens
};

export const contactFields: ContactField[] = [];

// Attachment rules (shown on the form, checked in the browser, and must be checked again by the server).
export const attachmentRules = {
  maxFiles: 5,
  maxMB: 10,
  maxTotalMB: 25,
  accept: '.pdf,.jpg,.jpeg,.png,.heic,.doc,.docx',
  label: 'PDF, JPG, PNG, HEIC, DOC or DOCX',
};
