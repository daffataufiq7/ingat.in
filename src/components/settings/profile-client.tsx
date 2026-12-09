"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Save, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ProfileClientProps {
  profile: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    image: string | null;
    role: "USER" | "ADMIN";
    hasPassword: boolean;
    createdAt: string;
  };
}

export function ProfileClient({ profile }: ProfileClientProps) {
  const router = useRouter();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone || "");
  const [image, setImage] = useState(profile.image || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || null,
          image: image.trim() || null,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal memperbarui profil.");
        return;
      }

      toast.success("Profil berhasil disimpan!");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentPassword || "oauth-placeholder",
          newPassword,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error?.message || "Gagal mengubah kata sandi.");
        return;
      }

      toast.success("Kata sandi berhasil diperbarui!");
      setCurrentPassword("");
      setNewPassword("");
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSavingPassword(false);
    }
  }

  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          Profil Pengguna
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Perbarui informasi akun pribadi dan keamanan kata sandimu.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-lg font-extrabold text-brand-dark dark:bg-emerald-950 dark:text-emerald-300">
              {initials || "U"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>{profile.name}</CardTitle>
                <Badge variant={profile.role === "ADMIN" ? "default" : "secondary"}>
                  {profile.role}
                </Badge>
              </div>
              <CardDescription>{profile.email}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">Nama Lengkap</Label>
                <Input
                  id="prof-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Alamat Email</Label>
                <Input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-phone">Nomor Telepon</Label>
                <Input
                  id="prof-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-image">URL Foto Profil (Opsional)</Label>
                <Input
                  id="prof-image"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Simpan Profil
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-brand" />
            Ubah Kata Sandi
          </CardTitle>
          <CardDescription>
            Gunakan kombinasi minimal 8 karakter yang memuat huruf dan angka.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {profile.hasPassword && (
                <div className="space-y-1.5">
                  <Label htmlFor="curr-pass">Kata Sandi Saat Ini</Label>
                  <Input
                    id="curr-pass"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="new-pass">Kata Sandi Baru</Label>
                <Input
                  id="new-pass"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="outline" disabled={savingPassword}>
                {savingPassword ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                Perbarui Kata Sandi
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
