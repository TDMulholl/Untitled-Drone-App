// "Ottawa, Ontario, Canada" as "Ottawa, Ontario", to save space.
export const shortPlace = (name: string) => name.split(', ').slice(0, 2).join(', ');

// The app is for Canada, so only other countries are named.
export const placeName = (name: string) => name.replace(/, Canada$/, '');
