import { Features } from '../components/home/Features'
import { FinalCTA } from '../components/home/FinalCTA'
import { Hero } from '../components/home/Hero'
import { HowItWorks } from '../components/home/HowItWorks'
import { Languages } from '../components/home/Languages'

export function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <Features />
      <Languages />
      <FinalCTA />
    </>
  )
}
