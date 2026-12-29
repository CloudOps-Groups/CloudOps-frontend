"use client";

import { useState } from "react";
import { SearchCheck } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import { Textarea } from "@/src/components/ui/textarea";

export interface RCAFormValue {
  symptom: string;
  service?: string;
  lookbackMinutes: number;
}

interface RCADialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (value: RCAFormValue) => void;
  disabled?: boolean;
}

export function RCADialog({
  open,
  onOpenChange,
  onSubmit,
  disabled = false,
}: RCADialogProps) {
  const [symptom, setSymptom] = useState("");
  const [service, setService] = useState("");
  const [lookbackMinutes, setLookbackMinutes] = useState("60");

  const canSubmit = symptom.trim().length > 0 && !disabled;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const minutes = Number(lookbackMinutes);
    onSubmit({
      symptom: symptom.trim(),
      service: service.trim() || undefined,
      lookbackMinutes:
        Number.isFinite(minutes) && minutes >= 5 ? Math.min(minutes, 10080) : 60,
    });
    setSymptom("");
    setService("");
    setLookbackMinutes("60");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border bg-muted">
            <SearchCheck className="h-5 w-5" />
          </div>
          <DialogTitle>Investigate incident (RCA)</DialogTitle>
          <DialogDescription>
            CloudOps will collect read-only evidence from connected GitHub, Jenkins,
            and Kubernetes tools, then generate a root-cause report.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="rca-symptom">Symptom / incident</Label>
            <Textarea
              id="rca-symptom"
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              placeholder="Example: checkout-api returns 500 errors for ~20% of requests"
              className="min-h-[96px]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="rca-service">Service / repo / job (optional)</Label>
            <Input
              id="rca-service"
              value={service}
              onChange={(e) => setService(e.target.value)}
              placeholder="checkout-api, owner/repo, or Jenkins job"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="rca-lookback">Lookback window</Label>
            <select
              id="rca-lookback"
              value={lookbackMinutes}
              onChange={(e) => setLookbackMinutes(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="15">Last 15 minutes</option>
              <option value="60">Last 60 minutes (default)</option>
              <option value="360">Last 6 hours</option>
              <option value="1440">Last 24 hours</option>
              <option value="10080">Last 7 days</option>
            </select>
          </div>

          <p className="text-xs text-muted-foreground">
            RCA mode is read-only. It does not restart pods, trigger builds, or modify systems.
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            Start investigation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
