import { redirect } from "next/navigation";

/** Legacy route — rewards now lives inside the driver experience. */
export default function RewardsRedirect() {
  redirect("/driver/rewards");
}
