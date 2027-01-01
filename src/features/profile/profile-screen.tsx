import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import {
  Ban,
  Bell,
  CalendarX,
  CircleHelp,
  Contrast,
  Copy,
  Flag,
  Heart,
  Link,
  Plus,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Page } from '@/lib/page';
import {
  errorText,
  logEvent,
  today,
  useCreator,
  useCreatorRecipes,
  useGrowth,
  useMe,
  usePendingUpload,
  useReports,
  type Recipe,
} from '@/data';
import { goToGallery } from '@/lib/tab-motion';
import { useAppearance } from '@/lib/appearance';
import { Welcome } from '@/lib/welcome';
import { useTabBarClearance } from '@/lib/layout';
import { deleteDraftsOf, draftScreen, useDrafts } from '@/lib/drafts';
import { HeaderName } from '@/lib/header-name';
import { paired } from '@/lib/sentences';
import { copyPage, openPage, useMyPage } from '@/lib/link';
import { loadMore } from '@/lib/more';
import { foundingUntil } from '@/lib/pricing';
import { openRecipe } from '@/lib/recipe-layer';
import { RecipePicture, RecipeTitle } from '@/lib/recipe-picture';
import { usePull } from '@/lib/pull';
import {
  ask,
  Avatar,
  ACCESS_WORD,
  AccessBadge,
  Badge,
  Button,
  Divider,
  haptic,
  Icon,
  IconButton,
  OnVideo,
  ProgressBar,
  Segmented,
  Text,
  Thumb,
  TileTitle,
  toast,
  useTiles,
} from '@/ui';

import { DraftTile } from './draft-tile';
import { EditProfileSheet } from './edit-profile-sheet';
import { earningsThisMonth } from './earnings';
import { ProfileMenu } from './profile-menu';
import { helpPages } from './help-screen';
import { RowDivider, Section, SettingsRow } from './settings-row';

const APPEARANCE = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

/**
 * The Profile tab, the same for everyone: who you are and your numbers, your recipes, your
 * account, then Sign out and Delete account.
 */
/** The ⋯ badge's 48 box, placed so its centre is on the 96 photo's edge at 45°: 48 + 48·cos 45° − 24. */
const BADGE_AT = Math.round(48 + 48 * Math.SQRT1_2 - 24);

/** "January 26". */
const dayName = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

export function ProfileScreen() {
  const router = useRouter();
  const tiles = useTiles(3);
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const signedIn = useMe((m) => m.signedIn);
  const name = useMe((m) => m.name);
  const myId = useMe((m) => m.id);
  const page = useMyPage();
  const subscriptions = useMe((m) => m.subscriptions);
  const signOut = useMe((m) => m.signOut);
  const { deleteAccount, askLeaving, stay } = useMe.getState();
  const leavingOn = useMe((m) => m.leavingOn);
  const setPhoto = useMe((m) => m.setPhoto);
  const posted = useCreatorRecipes(myId);
  const pull = usePull([['creator', myId], ['posted', myId], ['growth'], ['reports']], insets.top);
  const { data: recipes = [], total } = posted;
  const { data: mine } = useCreator(myId);
  const { data: growth } = useGrowth(signedIn);
  // You run salt.
  const owner = useMe((m) => m.owner);
  const { data: reports = [] } = useReports(owner);
  const suspended = useMe((m) => m.suspended);
  // Kept on this phone, ahead of what you've published.
  const saved = useDrafts((s) => s.drafts);
  const drafts = saved.filter((d) => d.owner === myId);
  const filled = recipes.length + drafts.length > 0;
  const founding = foundingUntil(mine, today());
  const [appearance, setAppearance] = useAppearance();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  if (!signedIn) {
    return (
      <Welcome bottom={insets.bottom + clearance} onContinue={() => router.push('/sign-in')} />
    );
  }

  const earned = growth ? `$${Math.round(earningsThisMonth(mine, growth))}` : '–';
  // A square crop from the photo library, uploaded as your picture.
  const pickPhoto = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    try {
      await setPhoto(asset.uri, asset.mimeType ?? 'image/jpeg');
      haptic('success');
    } catch (e) {
      logEvent('error', 'profile', `photo upload failed: ${errorText(e)}`);
      toast('Couldn’t upload your picture. Check your connection and try again');
    }
  };
  const leave = () =>
    ask('Sign out of Salt?', 'To get back in, you’ll need a new code by email.', [
      { label: 'Sign out', onPress: () => void signOut() },
    ]);
  const working = async (work: () => Promise<unknown>) => {
    setDeleting(true);
    setDeleteError('');
    await work()
      .catch(() => setDeleteError('Couldn’t reach Salt. Check your connection and try again.'))
      .finally(() => setDeleting(false));
  };
  /** At once, or when what people paid you for is over: they hear which before they say yes. */
  const deleteAll = () =>
    working(async () => {
      const { subscribers, on } = await askLeaving();
      const day = on && dayName(on);
      ask(
        'Delete your account?',
        day
          ? `${subscribers === 1 ? '1 person subscribes' : `${subscribers} people subscribe`} to you. They keep your recipes until ${day}, and nobody else sees them. Then everything is deleted.`
          : 'Your recipes go, and your subscriptions end. This can’t be undone.',
        [
          {
            ...{ label: day ? `Delete on ${day}` : 'Delete account', loses: true },
            onPress: () =>
              void working(async () => {
                const later = await deleteAccount();
                if (later) toast(paired(`Your account is deleted on ${dayName(later)}`));
                else await deleteDraftsOf(myId);
              }),
          },
        ],
      );
    });
  const keep = () =>
    ask(
      'Keep your account?',
      'Everybody sees your recipes again, and your subscribers go on as before.',
      [
        {
          label: 'Keep account',
          onPress: () =>
            void stay().then(
              () => toast('Your account stays'),
              () => toast('Couldn’t reach Salt. Check your connection and try again'),
            ),
        },
      ],
    );
  const joined = mine?.joined
    ? new Date(mine.joined).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : null;

  return (
    <>
      <Page
        edge={insets.top}
        refreshControl={pull}
        contentContainerStyle={{ paddingBottom: insets.bottom + clearance }}>
        {/* Centred, like a creator's page: 20 between groups, 8 within. The name stays where it was
            when the ⋯ sat on its own row above it. */}
        <View className="items-center gap-5 px-5 pt-6 pb-5">
          {/* The ⋯ (the system's own button) sits on the photo's edge like a badge: its centre
              on the circle at the bottom right (45°). */}
          <View>
            <Avatar name={name} size="xl" photo={mine?.photo} />
            <View
              className="absolute items-center justify-center"
              style={{ left: BADGE_AT, top: BADGE_AT, width: 48, height: 48 }}>
              <ProfileMenu
                onPhoto={() => void pickPhoto()}
                onEdit={() => setEditing(true)}
                onShare={() =>
                  void Share.share({
                    message: `${name} on Salt: ${page ? `https://${page}` : Linking.createURL(`creator/${myId}`)}`,
                  })
                }
              />
            </View>
          </View>
          <View className="items-center gap-2 self-stretch">
            <HeaderName name={name} />
            {joined || founding ? (
              <View className="flex-row flex-wrap items-center justify-center gap-2">
                {joined ? <Text tone="subtle">On Salt since {joined}</Text> : null}
                {founding ? <Badge label="Founding · 0% fee" /> : null}
              </View>
            ) : null}
            {mine?.bio ? (
              <Text tone="muted" className="text-center">
                {mine.bio}
              </Text>
            ) : null}
          </View>
          <View className="flex-row self-stretch">
            <Stat value={String(total)} label="Recipes" />
            <Stat value={String(mine?.subscribers ?? 0)} label="Subscribers" divided />
            <Stat value={earned} label="This month" divided />
          </View>
        </View>
        <Divider />
        {suspended ? (
          <>
            <Text className="px-5 py-5">
              Your account is suspended. Nobody sees what you posted, and you can’t post for now.
            </Text>
            <Divider />
          </>
        ) : null}
        {leavingOn ? (
          <>
            <SettingsRow
              icon={CalendarX}
              label={`Your account is deleted on ${dayName(leavingOn)}`}
              onPress={keep}
            />
            <Divider />
          </>
        ) : null}
        {page ? (
          <>
            <PageRow page={page} />
            <Divider />
          </>
        ) : null}

        <View className="flex-row items-baseline justify-between px-5 pt-5 pb-3">
          <Text variant="label">Your recipes</Text>
          <Text variant="caption" tone="subtle">
            {total} {total === 1 ? 'recipe' : 'recipes'}
            {drafts.length ? ` · ${drafts.length} ${drafts.length === 1 ? 'draft' : 'drafts'}` : ''}
          </Text>
        </View>
        {/* With no recipes yet, + runs full width (inside the page margins), as tall as a tile. */}
        <View className={`flex-row flex-wrap ${filled ? '' : 'px-5'}`}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New recipe"
            onPress={() => goToGallery(router)}
            style={filled ? tiles(0) : { flex: 1, height: tiles(0).height }}>
            <View
              // Darker than the page in light mode; the lifted surface in dark (already reads well).
              className={`h-full w-full items-center justify-center border border-secondary-subtle bg-secondary dark:border-surface-subtle dark:bg-surface ${filled ? '' : 'rounded-md'}`}>
              <Icon icon={Plus} size={28} tone="muted" />
            </View>
          </Pressable>
          {drafts.map((d, i) => (
            <DraftTile
              key={d.id}
              index={i + 1}
              draft={d}
              onPress={() => router.push(draftScreen(d))}
            />
          ))}
          {recipes.map((recipe, i) => (
            <RecipeTile
              key={recipe.id}
              index={drafts.length + i + 1}
              recipe={recipe}
              onPress={() => void openRecipe(router, 'profile', recipe)}
            />
          ))}
        </View>
        {/* Not by itself, as elsewhere: your account is under them. */}
        {posted.hasNextPage ? (
          <Button
            label="Show more"
            size="sm"
            variant="secondary"
            loading={posted.isFetchingNextPage}
            className="mt-4 self-center"
            onPress={loadMore(posted)}
          />
        ) : null}

        {/* Seven at most (owner, 2026-12-27): what else there is lives one page further in. */}
        <Section title="Account">
          <SettingsRow
            icon={Heart}
            label="Subscriptions"
            value={subscriptions.length ? String(subscriptions.length) : undefined}
            onPress={() => router.push('/subscriptions')}
          />
          <RowDivider />
          <SettingsRow
            icon={Wallet}
            label="Earnings and subscribers"
            value={earned}
            onPress={() => router.push('/earnings')}
          />
          <RowDivider />
          <SettingsRow
            icon={Bell}
            label="Notifications and emails"
            onPress={() => router.push('/notification-settings')}
          />
          <RowDivider />
          <SettingsRow
            icon={Contrast}
            label="Appearance"
            trailing={
              <Segmented
                look="menu"
                label="Appearance"
                options={[...APPEARANCE]}
                value={appearance}
                onChange={setAppearance}
              />
            }
          />
          <RowDivider />
          <SettingsRow icon={Ban} label="Blocked people" onPress={() => router.push('/blocked')} />
          {helpPages.length ? (
            <>
              <RowDivider />
              <SettingsRow
                icon={CircleHelp}
                label="Help and terms"
                onPress={() => router.push('/help-and-terms')}
              />
            </>
          ) : null}
          {owner ? (
            <>
              <RowDivider />
              <SettingsRow
                icon={Flag}
                label="Reports"
                value={reports.length ? String(reports.length) : 'None'}
                onPress={() => router.push('/reports')}
              />
            </>
          ) : null}
        </Section>

        <View className="gap-2.5 px-5 pt-9">
          <Button label="Sign out" size="lg" variant="secondary" onPress={leave} />
          {leavingOn ? null : (
            <>
              <Button
                label="Delete account"
                size="lg"
                variant="danger"
                loading={deleting}
                onPress={() => void deleteAll()}
              />
              {deleteError ? (
                <Text variant="label" tone="danger">
                  {deleteError}
                </Text>
              ) : (
                <Text variant="caption" tone="subtle">
                  Deleting ends your subscriptions and removes your recipes. It can&apos;t be
                  undone.
                </Text>
              )}
            </>
          )}
        </View>
      </Page>
      <EditProfileSheet open={editing} onClose={() => setEditing(false)} bio={mine?.bio ?? ''} />
    </>
  );
}

/** Your page on the web: the row opens it, and the icon copies its address. Too long, it's cut in the middle: the name is what counts. */
function PageRow({ page }: { page: string }) {
  const [opening, setOpening] = useState(false);
  return (
    <View className="flex-row items-center pr-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open your page, ${page}`}
        disabled={opening}
        onPress={() => {
          setOpening(true);
          void openPage().finally(() => setOpening(false));
        }}
        className="min-h-14 flex-1 flex-row items-center gap-3.5 py-3 pr-3 pl-5">
        <Icon icon={Link} size={20} />
        <View className="flex-1">
          <Text>Your page</Text>
          <Text variant="caption" tone="subtle" numberOfLines={1} ellipsizeMode="middle">
            {page}
          </Text>
        </View>
      </Pressable>
      {/* 36 and 4 around it: 44 to tap, the icon on the page's margin. */}
      <IconButton
        icon={Copy}
        label="Copy your link"
        haptic={null}
        onPress={() => void copyPage(page)}
      />
    </View>
  );
}

function Stat({ value, label, divided }: { value: string; label: string; divided?: boolean }) {
  return (
    <View
      className={`flex-1 items-center gap-1 py-1 ${divided ? 'border-l border-background-subtle' : ''}`}>
      <Text variant="stat">{value}</Text>
      <Text variant="caption" tone="subtle">
        {label}
      </Text>
    </View>
  );
}

function RecipeTile({
  index,
  recipe,
  onPress,
}: {
  index: number;
  recipe: Recipe;
  onPress: () => void;
}) {
  const size = useTiles(3)(index);
  // Still uploading: faded, with its progress along the bottom; it opens once the video is in.
  const upload = usePendingUpload(recipe.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${recipe.title}, ${ACCESS_WORD[recipe.access]}${
        upload ? (upload.failed ? ', upload failed' : ', uploading') : ''
      }`}
      onPress={upload ? undefined : onPress}
      style={size}>
      {upload ? (
        <View className="absolute inset-x-1.5 bottom-1.5 z-10">
          <ProgressBar fraction={upload.progress} label={`Uploading ${recipe.title}`} />
        </View>
      ) : null}
      {/* Its title is light: so is what shows under it before the picture comes. */}
      <OnVideo>
        <RecipePicture
          page="profile"
          id={recipe.id}
          className={`h-full w-full ${upload ? 'opacity-50' : ''}`}>
          <Thumb poster={recipe.media.poster} />
          <View className="absolute top-2 left-2">
            <AccessBadge access={recipe.access} small />
          </View>
          <TileTitle
            small
            title={recipe.title}
            frame={(words) => (
              <RecipeTitle page="profile" id={recipe.id} size={14} onVideo>
                {words}
              </RecipeTitle>
            )}
          />
        </RecipePicture>
      </OnVideo>
    </Pressable>
  );
}
