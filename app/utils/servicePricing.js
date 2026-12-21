// Helpers for freelancer service starting prices.

// Minimum allowed budget for a service from the service master list (birdFee.minimumBudget).
// Falls back to 1 when the master has no minimum set.
export const getMinimumStartingPrice = (service) => {
  let birdFee = service?.birdFee;
  if (typeof birdFee === "string") {
    try {
      birdFee = JSON.parse(birdFee);
    } catch {
      birdFee = null;
    }
  }
  const min = Number(birdFee?.minimumBudget);
  return Number.isFinite(min) && min > 0 ? Math.round(min) : 1;
};

// Reads freelancers.serviceDetails ({ [serviceId]: { price } }) from a profile-like object.
export const parseFreelancerServiceDetails = (value) => {
  let raw = null;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    raw =
      value.serviceDetails ??
      value.service_details ??
      value.freelancer?.serviceDetails ??
      value.freelancer?.service_details ??
      null;
  }
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
};

// Saved starting price for a service id, or null when none is set.
export const getSavedStartingPrice = (details, id) => {
  if (!details || !id) return null;
  const entry = details[String(id)];
  const price = Number(entry?.price);
  return Number.isFinite(price) && price > 0 ? Math.round(price) : null;
};

export const formatRupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
