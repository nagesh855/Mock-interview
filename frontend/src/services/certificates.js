function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;'
  })[character]);
}

export function createCertificateDownload(certificate) {
  const safeName = certificate.candidateName || 'Practice Candidate';
  const certificateSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1123" height="794" viewBox="0 0 1123 794">
  <rect width="1123" height="794" fill="#f8fafc"/>
  <rect x="34" y="34" width="1055" height="726" rx="12" fill="none" stroke="#1f4e79" stroke-width="8"/>
  <rect x="55" y="55" width="1013" height="684" rx="8" fill="none" stroke="#9fb8d0" stroke-width="2"/>
  <g text-anchor="middle" fill="#182436" font-family="Nirmala UI, Noto Sans Telugu, Noto Sans Devanagari, Arial, sans-serif">
    <text x="561" y="190" font-size="46" font-weight="700" fill="#1f4e79">CERTIFICATE OF ACHIEVEMENT</text>
    <text x="561" y="275" font-size="27">This certificate is awarded to</text>
    <text x="561" y="355" font-size="42" font-weight="700">${escapeXml(safeName)}</text>
    <text x="561" y="425" font-size="25">for successfully passing the ${escapeXml(certificate.difficulty.toUpperCase())} ${escapeXml(certificate.category.toUpperCase())} practice level</text>
    <text x="561" y="490" font-size="28" font-weight="700">Practice score: ${escapeXml(certificate.score)}/100</text>
    <text x="561" y="610" font-size="20">Issued ${escapeXml(new Date(certificate.issuedAt).toLocaleDateString())} · Certificate ID: ${escapeXml(certificate.id)}</text>
    <text x="561" y="665" font-size="17">Locally generated practice certificate; not an official examination credential.</text>
  </g>
</svg>`;
  const fileName = safeName.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'practice-candidate';
  return {
    href: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(certificateSvg)}`,
    fileName: `${fileName}-${certificate.category}-${certificate.difficulty}-certificate.svg`
  };
}
