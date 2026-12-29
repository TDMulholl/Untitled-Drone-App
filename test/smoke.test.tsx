import { render, screen } from '@testing-library/react-native';

import FirstScreen from '../src/app/index';
import { strings } from '../src/strings/en';

test('the first screen shows the app name', async () => {
  await render(<FirstScreen />);
  expect(screen.getByText(strings.appName)).toBeTruthy();
});
