/** A change in percent without its sign: from 10,000 % the decimals say nothing and take the room of the next column. */
export const percentText = (value: number) =>
  Math.abs(value) >= 1e4 ? Math.round(value).toLocaleString('en-US') : value.toFixed(2);
