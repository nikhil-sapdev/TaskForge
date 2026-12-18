import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SetupNotice() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl items-center p-4">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Connect Firebase to start TaskForge</CardTitle>
          <CardDescription>
            The app is built. It needs your free Firebase project (Spark plan) before login can work.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Open the{" "}
              <a
                className="font-medium text-primary underline"
                href="https://console.firebase.google.com/"
                target="_blank"
                rel="noreferrer"
              >
                Firebase console
              </a>{" "}
              and create a project. Stay on the free Spark plan.
            </li>
            <li>
              Build → Authentication → Get started → Sign-in method → enable{" "}
              <strong>Email/Password</strong>.
            </li>
            <li>
              Build → Firestore Database → Create database. Start in production mode. Pick a region.
            </li>
            <li>
              Project settings → General → Your apps → Web app. Copy the config values.
            </li>
            <li>
              Copy <code className="rounded bg-muted px-1">.env.example</code> to{" "}
              <code className="rounded bg-muted px-1">.env.local</code> and fill in the values.
            </li>
            <li>
              Deploy the security rules:{" "}
              <code className="rounded bg-muted px-1">npx firebase-tools deploy --only firestore:rules</code>
            </li>
            <li>Restart the dev server.</li>
          </ol>
          <p className="text-muted-foreground">
            Required variables: NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
            NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
            NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, NEXT_PUBLIC_FIREBASE_APP_ID.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
