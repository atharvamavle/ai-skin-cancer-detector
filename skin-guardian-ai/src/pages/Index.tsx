import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Camera, ClipboardList, Stethoscope, ArrowDown, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import DisclaimerBox from "@/components/DisclaimerBox";

const steps = [
  { icon: ClipboardList, title: "Record changes", desc: "Note where the spot is and when you first noticed it.", color: "from-primary to-accent" },
  { icon: Camera, title: "Compare photos", desc: "Place two photos side by side and add the dates you took them.", color: "from-accent to-[hsl(25,95%,55%)]" },
  { icon: Stethoscope, title: "Prepare for your visit", desc: "Bring your questions and observations to a dermatologist.", color: "from-[hsl(25,95%,55%)] to-primary" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] as const } }),
};

const stagger = {
  visible: { transition: { staggerChildren: 0.12 } },
};

export default function Index() {
  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="relative min-h-[90vh] flex items-center">
        {/* Gradient blobs */}
        <motion.div
          animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="gradient-blob gradient-blob-green w-[500px] h-[500px] -top-20 right-[10%]"
        />
        <motion.div
          animate={{ x: [0, -20, 0], y: [0, 30, 0], scale: [1, 1.15, 1] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="gradient-blob gradient-blob-purple w-[350px] h-[350px] top-[40%] -left-[5%]"
        />
        <motion.div
          animate={{ x: [0, 15, 0], y: [0, -15, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          className="gradient-blob gradient-blob-orange w-[250px] h-[250px] bottom-[10%] right-[25%]"
        />

        <div className="container relative z-10 py-20">
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-5xl mx-auto text-center"
          >
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-8 border border-primary/20"
            >
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              Research Prototype
            </motion.span>

            <h1 className="font-display text-massive mb-8">
              Prepare for your{" "}
              <span className="text-emerald-800">skin check</span>
            </h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed"
            >
              Compare photos, describe changes and save a summary for your dermatologist. You can start with notes alone.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.5 }}
              className="flex flex-wrap gap-4 justify-center"
            >
              <Link to="/scan">
                <Button variant="hero" size="lg" className="text-base px-8 py-6 rounded-full shadow-glow">
                  Prepare visit notes
                  <ArrowRight className="ml-1 h-5 w-5" />
                </Button>
              </Link>
              <Link to="/about">
                <Button variant="outline" size="lg" className="text-base px-8 py-6 rounded-full border-2">
                  Learn More
                </Button>
              </Link>
            </motion.div>
          </motion.div>

          {/* Scroll indicator */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2 }}
            className="absolute bottom-8 left-1/2 -translate-x-1/2"
          >
            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="flex flex-col items-center gap-2 text-muted-foreground"
            >
              <span className="text-xs font-medium tracking-widest uppercase">Scroll</span>
              <ArrowDown className="h-4 w-4" />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 relative">
        <div className="container">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.span variants={fadeUp} custom={0} className="text-sm font-semibold text-primary tracking-widest uppercase">
              Process
            </motion.span>
            <motion.h2 variants={fadeUp} custom={1} className="font-display text-4xl md:text-5xl font-bold mt-3">
              How It Works
            </motion.h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((step, i) => (
              <motion.div
                key={step.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                whileHover={{ y: -8, transition: { duration: 0.3 } }}
                className="group relative rounded-2xl border bg-card p-8 shadow-card overflow-hidden"
              >
                {/* Hover gradient bar */}
                <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${step.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                
                <div className="relative z-10">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center mb-6 shadow-lg`}>
                    <step.icon className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <span className="text-xs font-bold text-muted-foreground tracking-widest uppercase">
                    Step {i + 1}
                  </span>
                  <h3 className="font-display font-bold text-xl mt-2 mb-3">{step.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="py-12">
        <div className="container max-w-2xl">
          <DisclaimerBox />
        </div>
      </section>
    </div>
  );
}
