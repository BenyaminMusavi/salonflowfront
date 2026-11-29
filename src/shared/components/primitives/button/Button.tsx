import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/shared/utils/className";
import { SpinnerGapIcon } from "@phosphor-icons/react/ssr";

const buttonVariants = cva(
    "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    {
        variants: {
            variant: {
                default:
                    "bg-primary text-primary-foreground shadow hover:bg-primary/[0.9]",
                destructive:
                    "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/[0.9]",
                outline:
                    "border border-border-primary bg-surface text-foreground hover:bg-accent hover:text-accent-foreground",
                secondary:
                    "bg-surface-secondary text-content-bold",
                ghost: "hover:bg-accent hover:text-accent-foreground",
                link: "text-primary underline-offset-4 hover:underline",
            },
            shape: {
                default: "",
                rounded: "rounded-full"
            },
            size: {
                default: "h-12 px-4 py-2 text-sm",
                sm: "h-9 px-4 text-xs",
                lg: "h-14 px-8",
                icon: "h-12 w-12 min-h-12 min-w-12",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
            shape: "default",
        },
    }
)

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
        VariantProps<typeof buttonVariants> {
    asChild?: boolean
    isLoading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, shape, asChild = false, isLoading = false, disabled, children, ...props }, ref) => {
        const Comp = asChild ? Slot : "button"

        const getDisabledClasses = () => {
            if (disabled && !isLoading) {
                return "border-transparent bg-[var(--color-button-disabled)] text-[var(--color-button-disabled-foreground)] cursor-not-allowed shadow-none"
            }
            if (isLoading) {
                return "pointer-events-none"
            }
            return ""
        }

        return (
            <Comp
                className={cn(
                    buttonVariants({ variant, size, className, shape }),
                    getDisabledClasses(),
                    className
                )}
                ref={ref}
                disabled={disabled || isLoading}
                {...props}
            >
                {isLoading ? <SpinnerGapIcon className="h-8 w-8 animate-spin" /> : (children)}
            </Comp>
        )
    }
)
Button.displayName = "Button"

export { Button, buttonVariants }
