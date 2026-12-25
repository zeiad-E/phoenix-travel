// Cash on arrival or in person (PAY-01). Nothing happens online, so there is no webhook: the
// admin marks the booking as paid.
export const cashProvider = {
  code: 'CASH',
  isConfigured: () => true,
  start: () => ({ type: 'none' }),
};
