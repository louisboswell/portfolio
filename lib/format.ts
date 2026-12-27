const formatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(date: string) {
  return formatter.format(new Date(date));
}

const REVIEW_SITES = ["boxd.it", "letterboxd.com", "goodreads.com"];

export function linkLabel(link: string) {
  const host = new URL(link).hostname.replace(/^www\./, "");
  return REVIEW_SITES.includes(host) ? "Go to review" : host;
}
