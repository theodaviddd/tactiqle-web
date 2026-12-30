import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap text-[1.0625rem] font-bold transition duration-200 ease-smooth disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "crayon",
        destructive: "border border-destructive bg-transparent text-destructive hover:bg-destructive hover:text-destructive-foreground",
        outline: "border border-foreground/60 bg-transparent font-semibold hover:border-foreground hover:bg-accent",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        accent: "crayon",
        ghost: "font-semibold underline decoration-foreground/35 underline-offset-[5px] hover:decoration-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-11 px-4 text-base",
        lg: "h-[3.375rem] px-8 text-[1.3rem]",
        icon: "h-11 w-11",
      },
    },
    // Un crayon garde la place de sa pointe.
    compoundVariants: [
      { variant: ["default", "accent"], size: ["default", "sm"], className: "pr-14" },
      { variant: ["default", "accent"], size: "lg", className: "pr-16" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants } 