// Shared by the native form controls and request validation on the server.
export const contactRules = {
  name: {
    label: 'Full name', placeholder: 'Your full name', autocomplete: 'name', maxLength: 100,
    pattern: /.*\S.*\S.*/, message: 'Please enter your full name.',
  },
  phone: {
    label: 'Mobile number', type: 'tel', placeholder: '+966 50 000 0000', autocomplete: 'tel', maxLength: 30,
    pattern: /^\+?(?:[ .\(\)\-]*\d){7,15}[ .\(\)\-]*$/,
    message: 'Please enter a phone number with 7–15 digits, including your country code.',
  },
  email: {
    label: 'Email address', type: 'email', placeholder: 'you@example.com', autocomplete: 'email', maxLength: 254,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Please enter a valid email address.',
  },
}
