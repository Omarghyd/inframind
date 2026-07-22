"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Flag, Loader2, Pause, Pencil, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { INTERVIEW_STAGE_LABELS } from "@/lib/validation/enums";
import {
  correctAnswerAction, flagSensitiveAction, pauseInterviewAction, resumeInterviewAction,
  retryNextQuestionAction, submitAnswerAction,
} from "../actions";
import type { InterviewMessage, InterviewSession } from "@/lib/types/domain";

export function InterviewChat({
  session,
  messages,
  canCorrect,
  canFlag,
}: {
  session: InterviewSession;
  messages: InterviewMessage[];
  canCorrect: boolean;
  canFlag: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [answer, setAnswer] = useState("");
  const [isUncertain, setIsUncertain] = useState(false);
  const [isFlaggedSensitive, setIsFlaggedSensitive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isPaused = session.status === "paused";

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await submitAnswerAction(session.id, answer, { isUncertain, isFlaggedSensitive });
      if (result.error) {
        setError(result.error);
        return;
      }
      setAnswer("");
      setIsUncertain(false);
      setIsFlaggedSensitive(false);
      router.refresh();
    });
  }

  function retry() {
    setError(null);
    startTransition(async () => {
      const result = await retryNextQuestionAction(session.id);
      if (result.error) setError(result.error);
      router.refresh();
    });
  }

  function togglePause() {
    startTransition(async () => {
      await (isPaused ? resumeInterviewAction(session.id) : pauseInterviewAction(session.id));
      router.refresh();
    });
  }

  function saveCorrection(messageId: string) {
    startTransition(async () => {
      await correctAnswerAction(session.id, messageId, editValue);
      setEditingId(null);
      router.refresh();
    });
  }

  function toggleFlag(messageId: string) {
    startTransition(async () => {
      await flagSensitiveAction(session.id, messageId);
      router.refresh();
    });
  }

  const lastExpertMessage = [...messages].reverse().find((m) => m.role === "expert");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Badge variant="outline">{session.current_stage ? INTERVIEW_STAGE_LABELS[session.current_stage] : ""}</Badge>
        <Progress value={session.completion_percentage} className="flex-1" />
        <span className="w-10 text-right text-xs text-muted-foreground">{session.completion_percentage}%</span>
        <Button type="button" size="sm" variant="outline" onClick={togglePause} disabled={pending}>
          {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          {isPaused ? "Resume" : "Pause"}
        </Button>
      </div>

      <div className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto rounded-md border border-border p-4">
        {messages.length === 0 && <p className="text-sm text-muted-foreground">Waiting for the first question...</p>}
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col gap-1 ${m.role === "expert" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                m.role === "expert" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
              }`}
            >
              {editingId === m.id ? (
                <div className="flex flex-col gap-2">
                  <Textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    rows={2}
                    className="text-foreground"
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="secondary" onClick={() => saveCorrection(m.id)} disabled={pending}>
                      <Check className="h-3 w-3" /> Save
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      <X className="h-3 w-3" /> Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <p>{m.content}</p>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {m.is_uncertain && <span className="italic">marked uncertain</span>}
              {m.is_flagged_sensitive && (
                <span className="flex items-center gap-0.5 text-risk-high"><AlertTriangle className="h-3 w-3" /> sensitive</span>
              )}
              {m.corrected_from && <span>corrected</span>}
              {canCorrect && m.role === "expert" && editingId !== m.id && m.id === lastExpertMessage?.id && (
                <button type="button" className="flex items-center gap-0.5 hover:text-foreground" onClick={() => { setEditingId(m.id); setEditValue(m.content); }}>
                  <Pencil className="h-3 w-3" /> Correct
                </button>
              )}
              {canFlag && (
                <button type="button" className="flex items-center gap-0.5 hover:text-foreground" onClick={() => toggleFlag(m.id)}>
                  <Flag className="h-3 w-3" /> {m.is_flagged_sensitive ? "Unflag" : "Flag sensitive"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          <span>{error}</span>
          <Button type="button" size="sm" variant="outline" onClick={retry} disabled={pending}>
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Retry"}
          </Button>
        </div>
      )}

      {!isPaused && (
        <div className="flex flex-col gap-2">
          <Textarea
            ref={textareaRef}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type the expert's answer..."
            rows={3}
            disabled={pending}
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <label className="flex items-center gap-1.5">
                <Checkbox checked={isUncertain} onCheckedChange={(v) => setIsUncertain(v === true)} /> Not fully certain
              </label>
              <label className="flex items-center gap-1.5">
                <Checkbox checked={isFlaggedSensitive} onCheckedChange={(v) => setIsFlaggedSensitive(v === true)} /> Contains sensitive info
              </label>
            </div>
            <Button type="button" onClick={submit} disabled={pending || !answer.trim()}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send answer"}
            </Button>
          </div>
        </div>
      )}
      {isPaused && (
        <p className="text-center text-sm text-muted-foreground">This interview is paused. Resume to continue answering.</p>
      )}
    </div>
  );
}
