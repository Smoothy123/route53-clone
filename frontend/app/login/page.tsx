"use client";

import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Checkbox from "@cloudscape-design/components/checkbox";
import Container from "@cloudscape-design/components/container";
import Form from "@cloudscape-design/components/form";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import Link from "@cloudscape-design/components/link";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AwsLogo } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";

const DEMO = { account: "demo", username: "admin", password: "route53demo" };

function LoginForm() {
  const params = useSearchParams();
  const [account, setAccount] = useState(DEMO.account);
  const [username, setUsername] = useState(DEMO.username);
  const [password, setPassword] = useState(DEMO.password);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("r53.account");
      if (saved) setAccount(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const submit = async () => {
    setTouched(true);
    if (!account || !username || !password) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.login(account, username, password);
      try {
        if (remember) localStorage.setItem("r53.account", account);
        else localStorage.removeItem("r53.account");
      } catch {
        /* ignore */
      }
      const redirect = params.get("redirect");
      window.location.href = redirect && redirect.startsWith("/") ? redirect : "/dashboard";
    } catch (e) {
      setError(errorMessage(e));
      setSubmitting(false);
    }
  };

  return (
    <div className="r53-login">
      <div className="r53-login-logo">
        <AwsLogo />
      </div>
      <div className="r53-login-card">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Container>
            <Form
              header={
                <Header variant="h1" description="Route 53 Clone — demo console">
                  Sign in as IAM user
                </Header>
              }
              actions={
                <Button variant="primary" formAction="submit" loading={submitting} fullWidth>
                  Sign in
                </Button>
              }
            >
              <SpaceBetween size="m">
                <Alert type="info" header="This is not an AWS sign-in page">
                  This is a demo clone for evaluation. Never enter real AWS credentials. Demo account{" "}
                  <strong>{DEMO.account}</strong>, user <strong>{DEMO.username}</strong>, password{" "}
                  <strong>{DEMO.password}</strong>.
                </Alert>
                {error && (
                  <Alert type="error" header="Sign-in failed">
                    {error}
                  </Alert>
                )}
                <FormField
                  label="Account ID (12 digits) or account alias"
                  errorText={touched && !account ? "Enter an account ID or alias." : undefined}
                >
                  <Input value={account} onChange={(e) => setAccount(e.detail.value)} autoFocus />
                </FormField>
                <FormField label="IAM username" errorText={touched && !username ? "Enter your IAM username." : undefined}>
                  <Input value={username} onChange={(e) => setUsername(e.detail.value)} autoComplete="username" />
                </FormField>
                <FormField label="Password" errorText={touched && !password ? "Enter your password." : undefined}>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.detail.value)} autoComplete="current-password" />
                </FormField>
                <Checkbox checked={remember} onChange={(e) => setRemember(e.detail.checked)}>
                  Remember this account
                </Checkbox>
                <Box variant="small">
                  <Link
                    onFollow={() => {
                      setAccount(DEMO.account);
                      setUsername(DEMO.username);
                      setPassword(DEMO.password);
                    }}
                  >
                    Fill in demo credentials
                  </Link>
                </Box>
              </SpaceBetween>
            </Form>
          </Container>
        </form>
      </div>
      <Box variant="small" color="text-body-secondary" textAlign="center" margin={{ top: "l" }}>
        Route 53 Clone is a demo project and is not affiliated with Amazon Web Services.
      </Box>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
