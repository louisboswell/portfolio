const formatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(date: string) {
  return formatter.format(new Date(date));
}

const REVIEW_SITES: Record<string, string> = {
  "boxd.it": "Letterboxd",
  "letterboxd.com": "Letterboxd",
  "goodreads.com": "Goodreads",
};

export function linkLabel({ link, comment }: { link: string; comment: string | null }) {
  const host = new URL(link).hostname.replace(/^www\./, "");
  const site = REVIEW_SITES[host];
  if (!site) return host;
  return comment ? "Go to review" : `View on ${site}`;
}
