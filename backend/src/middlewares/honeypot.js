// Spam trap for public forms (REV-06). The form has a `website` field that people never see, so
// only a bot fills it in. The bot gets `decoyBody`, the same answer as a real submission, and
// nothing is saved: an error would teach it to leave the field empty.
export function honeypot(decoyBody) {
  return (req, res, next) => {
    if (req.body?.website) return res.status(201).json(decoyBody);
    return next();
  };
}
