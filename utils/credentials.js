const validCredential = c => c.verificationStatus === "verified" && !!(c.fileUrl && c.issuer && c.year) && (!c.expiryDate || c.expiryDate >= new Date().toISOString().slice(0,10));
const publicCredential = c => Object.fromEntries(["title","issuer","year","kind","level","major","issuedDate","expiryDate","certCode","verificationStatus","blockchainTxHash","documentHash"].map(k=>[k,c[k]]));
module.exports = {validCredential, publicCredential};
