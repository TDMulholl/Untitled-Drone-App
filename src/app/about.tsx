import Constants from 'expo-constants';
import { router, Stack } from 'expo-router';
import { Linking } from 'react-native';

import { credits } from '../strings/credits';
import { strings } from '../strings/en';
import { DisclaimerLines } from '../ui/DisclaimerGate';
import { Button, Card, LinkText, Page, Words } from '../ui/kit';

const CONTACT_PAGE = 'https://github.com/TDMulholl/Untitled-Drone-App/issues';
const text = strings.about;

const openPage = (url: string) => void Linking.openURL(url);

export default function AboutScreen() {
  return (
    <Page>
      <Stack.Screen options={{ title: text.title }} />
      <Words kind="title">{strings.appName}</Words>
      <Words kind="muted">{text.version(Constants.expoConfig?.version ?? '')}</Words>
      <Card>
        <Words kind="heading">{strings.disclaimer.title}</Words>
        <DisclaimerLines />
      </Card>
      <Card>
        <Words kind="heading">{text.credits}</Words>
        {credits.map(({ name, use, url }) => (
          <LinkText key={name} label={name} detail={use} onPress={() => openPage(url)} />
        ))}
      </Card>
      <Button kind="plain" label={text.privacy} onPress={() => router.push('/privacy')} />
      <Button kind="plain" label={text.licences} onPress={() => router.push('/licences')} />
      <Button kind="plain" label={text.contact} onPress={() => openPage(CONTACT_PAGE)} />
      <Words kind="muted">{text.contactHelp}</Words>
    </Page>
  );
}
