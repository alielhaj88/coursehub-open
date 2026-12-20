"use client";
import Link from "next/link";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead } from "@/components/shell/MobileHead";
import { Icon } from "@/components/icons";
import { useJob } from "@/lib/create/job";
import { usePrivate } from "@/lib/private/store";
import { useSyncStatus } from "@/lib/sync/engine";
import { Flow } from "./Flow";
import { Build } from "./Build";
import "@/styles/screens/settings.css";
import "@/styles/screens/create.css";

/** Library > Create a course: the question flow, or the course being written when one is under way. */
export function CreateScreen() {
  const job = useJob(s => s.job);
  const loaded = useJob(s => s.loaded);
  const email = useSyncStatus(s => s.email);
  const userId = usePrivate(s => s.userId);
  const signedIn = !!(email || userId);
  const building = !!job;

  return (
    <AppFrame active="library" mainClassName="create" mobileHead={<MobileHead back="/library" backLabel="Library" title={building ? "Your new course" : "New course"} />}
      head={
        <header className="page-head ct-head">
          <div>
            <h1>{building ? "Your new course" : "Create a course"}</h1>
            <p className="sub">{building ? "Written for you, lesson by lesson." : "Answer a few questions and CourseHub writes a full course for you."}</p>
          </div>
          {!building && <Link className="btn btn-ghost btn-sm ct-import" href="/import"><Icon name="download" className="ic-sm" />Import a course file</Link>}
        </header>
      }>
      {!loaded ? <div className="ct-pane" aria-busy="true" /> : job ? <Build job={job} /> : <Flow signedIn={signedIn} />}
    </AppFrame>
  );
}
