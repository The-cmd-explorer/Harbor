import { notFound, redirect } from "next/navigation";
import Conversation from "@/components/Conversation";
import { createClient } from "@/lib/supabase/server";
import type { Message, Profile } from "@/lib/types";

export default async function ConversationPage({
  params,
}: {
  params: { userId: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (params.userId === user.id) redirect("/app");

  const { data: partner } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", params.userId)
    .maybeSingle();

  if (!partner) notFound();

  const { data: self } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const { data: messages } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${user.id},recipient_id.eq.${params.userId}),and(sender_id.eq.${params.userId},recipient_id.eq.${user.id})`
    )
    .order("created_at", { ascending: true })
    .limit(200);

  return (
    <Conversation
      self={self as Profile}
      partner={partner as Profile}
      initialMessages={(messages as Message[]) ?? []}
      giphyEnabled={Boolean(process.env.GIPHY_API_KEY)}
    />
  );
}
