<!-- ABOUTME: Landing page for Qualia Garden. -->
<!-- ABOUTME: Brief site overview with links to Blog and Polls sections. -->

<svelte:head>
	<title>Qualia Garden — AI Psychology & Welfare Research</title>
	<meta
		name="description"
		content="Exploring AI psychology, welfare, consciousness, and rights through research, writing, and systematic opinion polling."
	/>
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<main class="max-w-3xl mx-auto px-6 py-20">
		<div class="text-center mb-16">
			<h1 class="text-4xl font-bold text-slate-900 tracking-tight mb-4">Qualia Garden</h1>
			<p class="text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
				Exploring AI psychology, welfare, consciousness, and rights — through research, writing, and systematic opinion
				polling.
			</p>
		</div>

		<div class="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-xl mx-auto">
			<a
				href="/blog"
				class="group bg-white rounded-xl border border-slate-200 p-6 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200"
			>
				<h2 class="text-xl font-semibold text-slate-900 group-hover:text-slate-700 transition-colors mb-2">Blog</h2>
				<p class="text-sm text-slate-500 leading-relaxed">
					Writing on AI psychology, welfare, consciousness, and what it means for how we build and treat AI systems.
				</p>
			</a>

			<a
				href="/polls"
				class="group bg-white rounded-xl border border-slate-200 p-6 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200"
			>
				<h2 class="text-xl font-semibold text-slate-900 group-hover:text-slate-700 transition-colors mb-2">Polls</h2>
				<p class="text-sm text-slate-500 leading-relaxed">
					Surveying AI models using established human values research and comparing their responses with human data.
				</p>
			</a>
		</div>
	</main>
</div>
