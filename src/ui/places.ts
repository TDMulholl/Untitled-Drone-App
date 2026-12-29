// "Ottawa, Ontario, Canada" as "Ottawa, Ontario", to save space.
export const shortPlace = (name: string) => name.split(', ').slice(0, 2).join(', ');
