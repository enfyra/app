<template>
  <div
    ref="containerRef"
    :class="['relative', shapeClasses, containerClass]"
    :style="[aspectRatioStyle, containerStyle]"
  >
    <div
      v-if="isLoading"
      :class="['absolute inset-0', shapeClasses]"
      :style="loadingStyle"
    >
      <div
        class="absolute inset-0 bg-[var(--surface-muted)]"
        :class="shapeClasses"
      />

      <div
        class="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent dark:via-white/10"
        :class="[shapeClasses, 'animate-shimmer']"
      />

      <div class="absolute inset-0 flex items-center justify-center">
        <UIcon
          name="lucide:image"
          class="text-[var(--text-quaternary)] opacity-50"
          size="24"
        />
      </div>
    </div>

    <div
      v-show="hasError && !isRetrying"
      :class="[
        'absolute inset-0 flex flex-col items-center justify-center',
        'bg-[var(--surface-muted)] text-[var(--text-quaternary)]',
        shapeClasses,
      ]"
    >
      <UIcon name="lucide:image-off" size="24" class="mb-2 opacity-50" />
      <span v-if="showErrorText" class="text-xs text-center px-2">
        {{ errorText }}
      </span>
      <UButton
        v-if="allowRetry"
        size="xs"
        variant="ghost"
        @click="handleManualRetry"
        class="mt-2"
      >
        Retry
      </UButton>
    </div>

    <img
      v-if="shouldLoad"
      ref="imageRef"
      :src="imageSrc"
      :alt="alt"
      :class="[objectFitClass, imageClass]"
      :style="{
        opacity: isLoading ? 0 : 1,
        transition: 'opacity var(--duration-emphasized) var(--ease-enter)',
      }"
      loading="lazy"
      decoding="async"
      @load="handleLoad"
      @error="handleError"
    />
  </div>
</template>

<script setup lang="ts">
type ImageShape = "square" | "rounded" | "circle" | "none";

interface Props {
  src: string;
  alt?: string;
  class?: string;
  containerClass?: string;
  shape?: ImageShape;
  aspectRatio?: string;
  fallbackSrc?: string;
  allowRetry?: boolean;
  showErrorText?: boolean;
  errorText?: string;
  customLoadingSize?: string;
  objectFit?: "cover" | "contain";
  autoFormat?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  alt: "",
  class: "",
  containerClass: "",
  shape: "none",
  aspectRatio: "",
  fallbackSrc: "",
  allowRetry: true,
  showErrorText: false,
  errorText: "Failed to load image",
  customLoadingSize: "",
  objectFit: "cover",
  autoFormat: true,
});

const containerRef = ref<HTMLDivElement>();
const imageRef = ref<HTMLImageElement>();
const isLoading = ref(true);
const hasError = ref(false);
const isRetrying = ref(false);
const retryCount = ref(0);
const isInViewport = ref(false);
const maxRetries = 3;
const retryTimer = ref<ReturnType<typeof setTimeout> | null>(null);

const imageSrc = computed(() => {
  let src = props.src;

  if (props.autoFormat && src.includes("/assets/")) {
    const isExternalProtocol = /^(https?:)?\/\//i.test(src);
    if (!isExternalProtocol) {
      if (!src.startsWith("/assets/")) {
        src = src.replace(/^\/?(assets\/)/, "/assets/");
      }
      const url = new URL(src, window.location.origin);
      if (!url.searchParams.has("format")) {
        url.searchParams.set("format", "webp");
      }
      src = url.pathname + url.search;
    } else {
      try {
        const url = new URL(src, window.location.origin);
        if (url.origin === window.location.origin) {
          if (!url.searchParams.has("format")) {
            url.searchParams.set("format", "webp");
          }
          src = url.pathname + url.search;
        }
      } catch {
      }
    }
  }

  return src;
});

const shapeClasses = computed(() => {
  const shapes = {
    square: "",
    rounded: "rounded-[var(--radius-control)]",
    circle: "rounded-full",
    none: "",
  };
  return shapes[props.shape];
});

const aspectRatioStyle = computed(() => {
  if (props.aspectRatio) {
    return { aspectRatio: props.aspectRatio };
  }
  return {
    minWidth: "100px",
    minHeight: "100px",
  };
});

const imageClass = computed(() => props.class);
const objectFitClass = computed(() =>
  props.objectFit === "contain" ? "object-contain" : "object-cover"
);

const loadingStyle = computed(() => {
  if (props.customLoadingSize) {
    return {
      width: props.customLoadingSize,
      height: props.customLoadingSize,
    };
  }
  return {};
});

const containerStyle = computed(() => {
  if (props.customLoadingSize && isLoading.value) {
    return {
      width: props.customLoadingSize,
      height: props.customLoadingSize,
    };
  }
  return {};
});

const shouldLoad = computed(() => {
  return isInViewport.value;
});

function handleLoad() {
  isLoading.value = false;
  hasError.value = false;
  isRetrying.value = false;
}

function handleError() {
  isLoading.value = false;
  isRetrying.value = false;

  if (props.fallbackSrc && retryCount.value === 0) {
    retryCount.value++;
    const img = imageRef.value;
    if (img instanceof HTMLImageElement && props.fallbackSrc) {
      img.src = props.fallbackSrc;
    }
  } else if (retryCount.value < maxRetries) {
    retryCount.value++;
    retryTimer.value = setTimeout(() => {
      retryLoad();
    }, 1000 * retryCount.value);
  } else {
    hasError.value = true;
    if (import.meta.dev) {
      console.warn(
        `Failed to load image after ${maxRetries} retries:`,
        props.src
      );
    }
  }
}

function handleManualRetry() {
  retryCount.value = 0;
  retryLoad();
}

function retryLoad() {
  if (retryCount.value < maxRetries) {
    isRetrying.value = true;
    hasError.value = false;
    isLoading.value = true;
    retryCount.value++;

    const img = imageRef.value;
    if (img instanceof HTMLImageElement) {
      img.src = "";
      requestAnimationFrame(() => {
        if (imageRef.value instanceof HTMLImageElement) {
          imageRef.value.src = imageSrc.value;
        }
      });
    }
  } else {
    if (import.meta.dev) {
      console.warn(`Max retries (${maxRetries}) reached for image:`, props.src);
    }
  }
}

const observer = ref<IntersectionObserver>();

onMounted(() => {
  isLoading.value = true;

  if ("IntersectionObserver" in window) {
    nextTick(() => {
      if (!containerRef.value) return;

      observer.value = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !isInViewport.value) {
              isInViewport.value = true;
              observer.value?.disconnect();
            }
          });
        },
        {
          rootMargin: "50px",
          threshold: 0.01,
        }
      );

      observer.value.observe(containerRef.value);
    });
  } else {
    isInViewport.value = true;
  }
});

onBeforeUnmount(() => {
  if (observer.value) {
    observer.value.disconnect();
    observer.value = undefined;
  }

  if (retryTimer.value) {
    clearTimeout(retryTimer.value);
    retryTimer.value = null;
  }
});

onUnmounted(() => {
  observer.value?.disconnect();
});

watch(
  () => props.src,
  (newSrc, oldSrc) => {
    
    isLoading.value = true;
    hasError.value = false;
    isRetrying.value = false;
    retryCount.value = 0;

    if (newSrc !== oldSrc && imageRef.value) {
      
      imageRef.value.src = "";

      if (isInViewport.value) {
        nextTick(() => {
          if (imageRef.value) {
            imageRef.value.src = imageSrc.value;
          }
        });
      }
    }
  }
);
</script>
