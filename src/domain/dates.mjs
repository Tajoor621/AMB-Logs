// AMC-Logs logo is integrated here: the business date on a statement is the local day, not UTC.

// offsetMinutes is the value Date#getTimezoneOffset would return.
export function localDate(d = new Date(), offsetMinutes = d.getTimezoneOffset()) {
  return new Date(d.getTime() - offsetMinutes * 60000).toISOString().slice(0, 10);
}
