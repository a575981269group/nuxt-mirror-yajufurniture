<script setup>
import page from '~/assets/mirror.json'

useHead({ bodyAttrs: { class: "" } })
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="mirror-page" v-html="page.body" />
</template>

<style>
/* the mirrored stylesheet owns the layout; this only prevents Nuxt defaults from shifting it */
.mirror-page { display: block; }
</style>
