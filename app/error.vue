<template>
  <div
      class="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden p-6"
      role="main"
      aria-labelledby="error-title"
    >
      <div class="relative mx-auto w-full max-w-[472px] overflow-hidden text-center">
        <div class="mb-6 flex justify-center">
          <div
            :class="[
              'flex size-20 items-center justify-center rounded-2xl border',
              error.statusCode === 404
                ? 'border-[var(--border-default)] bg-[var(--surface-muted)] text-[var(--text-tertiary)]'
                : 'border-[var(--state-danger-outline-border)] bg-[var(--state-danger-soft-bg)] text-[var(--status-danger-base)]',
            ]"
          >
            <UIcon
              :name="error.statusCode === 403 ? 'lucide:shield-x' : error.statusCode === 404 ? 'lucide:file-question' : 'lucide:alert-circle'"
              class="size-10"
            />
          </div>
        </div>

        <h1
          id="error-title"
          class="mb-3 text-5xl font-bold tracking-tight text-[var(--text-primary)] sm:text-6xl"
          aria-live="assertive"
        >
          {{ error.statusCode || "500" }}
        </h1>

        <h2 class="text-xl font-semibold text-[var(--text-primary)] mb-2 [overflow-wrap:anywhere]">
          {{ error.statusMessage || "Server Error" }}
        </h2>

        <p
          class="mt-4 mb-8 text-base text-[var(--text-tertiary)] sm:text-lg max-w-md mx-auto [overflow-wrap:anywhere]"
          role="alert"
        >
          {{ errorDescription }}
        </p>

        <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
          <UButton
            icon="lucide:home"
            size="lg"
            variant="solid"
            color="primary"
            @click="handleError"
            aria-label="Go back to homepage"
            class="w-full sm:w-auto"
          >
            Back to Home Page
          </UButton>

          <UButton
            variant="outline"
            icon="lucide:refresh-cw"
            size="lg"
            @click="refresh"
            aria-label="Refresh the page"
            class="w-full sm:w-auto"
          >
            Try Again
          </UButton>
        </div>
      </div>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from "#app";

const props = defineProps<{
  error: NuxtError;
}>();

const errorDescription = computed(() => {
  if (props.error.statusCode === 404) {
    return "The page you are looking for could not be found.";
  }
  if (props.error.statusCode === 403) {
    return (
      props.error.message ||
      "You do not have permission to access this resource. Please contact your administrator if you believe this is an error."
    );
  }
  if (props.error.statusCode === 500) {
    return "Something went wrong on our end. Please try again later.";
  }
  return props.error.message || "An unexpected error occurred.";
});

const handleError = () => clearError({ redirect: "/" });
const refresh = () => window.location.reload();

useHead({
  title: computed(() => `Error ${props.error.statusCode} - Enfyra App`),
  meta: [
    {
      name: "description",
      content: computed(() => errorDescription.value),
    },
  ],
});
</script>
